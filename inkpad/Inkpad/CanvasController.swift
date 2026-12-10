import UIKit
import PencilKit
import UIKit.UIGestureRecognizerSubclass

/// The editor surface. Layers, back to front:
/// paper (colour + pattern) -> items (images, text) -> PencilKit canvas (ink) -> overlay (selection, eraser ring).
/// The canvas is a zooming scroll view; the paper and item layers follow its offset and zoom.
final class CanvasController: UIViewController, PKCanvasViewDelegate, UIDropInteractionDelegate, UIGestureRecognizerDelegate {
    static let worldSize: CGFloat = 60_000

    let store: NoteStore
    let noteID: UUID
    let model: EditorModel
    private(set) var meta: NoteMeta

    let paper = PaperView()
    let itemsLayer = UIView()
    let canvas = PKCanvasView()
    let overlay = SelectionOverlay()

    private var itemViews: [UUID: UIView] = [:]
    private var eraserGesture: ImmediatePan!
    private var didPlace = false
    private var dirty = false
    private var saveWork: DispatchWorkItem?

    init(store: NoteStore, noteID: UUID, model: EditorModel) {
        self.store = store
        self.noteID = noteID
        self.model = model
        self.meta = store.meta(noteID) ?? NoteMeta(id: noteID, title: "Untitled", updated: Date(),
                                                    background: "#FFFFFF", pattern: .blank, items: [])
        super.init(nibName: nil, bundle: nil)
    }

    required init?(coder: NSCoder) { fatalError() }

    // MARK: Setup

    override func viewDidLoad() {
        super.viewDidLoad()
        // Ink keeps its true colour whatever the system appearance; the paper colour is the user's choice.
        view.overrideUserInterfaceStyle = .light
        view.clipsToBounds = true

        paper.frame = view.bounds
        paper.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        view.addSubview(paper)

        itemsLayer.layer.anchorPoint = .zero
        itemsLayer.bounds = CGRect(x: 0, y: 0, width: Self.worldSize, height: Self.worldSize)
        itemsLayer.isUserInteractionEnabled = false
        view.addSubview(itemsLayer)

        canvas.frame = view.bounds
        canvas.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        canvas.backgroundColor = .clear
        canvas.isOpaque = false
        canvas.drawingPolicy = .pencilOnly          // finger scrolls and zooms, Pencil draws
        canvas.delegate = self
        canvas.minimumZoomScale = 0.15
        canvas.maximumZoomScale = 6
        canvas.bouncesZoom = true
        canvas.showsVerticalScrollIndicator = false
        canvas.showsHorizontalScrollIndicator = false
        canvas.contentInsetAdjustmentBehavior = .never
        canvas.panGestureRecognizer.allowedTouchTypes = [NSNumber(value: UITouch.TouchType.direct.rawValue)]
        canvas.panGestureRecognizer.minimumNumberOfTouches = 1
        canvas.drawing = store.drawing(noteID)
        view.addSubview(canvas)

        overlay.frame = view.bounds
        overlay.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        overlay.controller = self
        view.addSubview(overlay)

        eraserGesture = ImmediatePan(target: self, action: #selector(handleErase(_:)))
        eraserGesture.allowedTouchTypes = [NSNumber(value: UITouch.TouchType.pencil.rawValue),
                                           NSNumber(value: UITouch.TouchType.indirectPointer.rawValue)]
        eraserGesture.isEnabled = false
        canvas.addGestureRecognizer(eraserGesture)

        let press = UILongPressGestureRecognizer(target: self, action: #selector(handleLongPress(_:)))
        press.allowedTouchTypes = [NSNumber(value: UITouch.TouchType.direct.rawValue)]
        press.minimumPressDuration = 0.35
        press.delegate = self
        canvas.addGestureRecognizer(press)

        let tap = UITapGestureRecognizer(target: self, action: #selector(handleTap(_:)))
        tap.allowedTouchTypes = [NSNumber(value: UITouch.TouchType.direct.rawValue)]
        tap.cancelsTouchesInView = false
        tap.delegate = self
        canvas.addGestureRecognizer(tap)

        view.addInteraction(UIDropInteraction(delegate: self))

        for item in meta.items { addView(for: item) }
        applyPaper()
        applyTool()
    }

    override func viewDidLayoutSubviews() {
        super.viewDidLayoutSubviews()
        guard !didPlace, canvas.bounds.width > 0 else { return }
        didPlace = true
        let z = meta.zoom ?? 1
        canvas.zoomScale = z
        canvas.contentSize = CGSize(width: Self.worldSize * z, height: Self.worldSize * z)
        if let o = meta.offset {
            canvas.contentOffset = o
        } else {
            // Start in the middle of the world so there is room to go in every direction.
            canvas.contentOffset = CGPoint(x: Self.worldSize * z / 2 - canvas.bounds.width / 2,
                                           y: Self.worldSize * z / 2 - canvas.bounds.height / 2)
        }
        syncLayers()
        sharpenText()
    }

    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        canvas.becomeFirstResponder()
    }

    // MARK: Model -> canvas

    func applyTool() {
        let erasing = model.tool == .eraser
        eraserGesture?.isEnabled = erasing
        canvas.drawingGestureRecognizer.isEnabled = !erasing
        switch model.tool {
        case .pen: canvas.tool = PKInkingTool(.pen, color: model.uiColor, width: model.width)
        case .lasso: canvas.tool = PKLassoTool()
        case .eraser: break
        }
    }

    func applyPaper() {
        let bg = model.uiBackground
        paper.background = bg
        paper.pattern = model.pattern
        paper.setNeedsDisplay()
        if meta.background != bg.hex || meta.pattern != model.pattern {
            meta.background = bg.hex
            meta.pattern = model.pattern
            UserDefaults.standard.set(bg.hex, forKey: "lastBackground")
            UserDefaults.standard.set(model.pattern.rawValue, forKey: "lastPattern")
            markDirty()
        }
    }

    func setTitle(_ title: String) {
        let t = title.trimmingCharacters(in: .whitespaces)
        meta.title = t.isEmpty ? "Untitled" : t
        markDirty()
    }

    // MARK: Scroll and zoom

    func scrollViewDidScroll(_ scrollView: UIScrollView) { syncLayers() }
    func scrollViewDidZoom(_ scrollView: UIScrollView) { syncLayers() }

    func scrollViewDidEndZooming(_ scrollView: UIScrollView, with view: UIView?, atScale scale: CGFloat) {
        sharpenText()
        scheduleSave()
    }

    func scrollViewDidEndDecelerating(_ scrollView: UIScrollView) { scheduleSave() }
    func scrollViewDidEndDragging(_ scrollView: UIScrollView, willDecelerate decelerate: Bool) {
        if !decelerate { scheduleSave() }
    }

    private func syncLayers() {
        let z = canvas.zoomScale
        let o = canvas.contentOffset
        CATransaction.begin()
        CATransaction.setDisableActions(true)
        itemsLayer.transform = CGAffineTransform(scaleX: z, y: z)
        itemsLayer.layer.position = CGPoint(x: -o.x, y: -o.y)
        CATransaction.commit()
        paper.offset = o
        paper.zoom = z
        paper.setNeedsDisplay()
        overlay.refresh()
    }

    /// Re-render text at the current zoom so it stays crisp.
    private func sharpenText() {
        let s = min(view.window?.screen.scale ?? 2, 3) * min(max(canvas.zoomScale, 1), 4)
        for case let label as UILabel in itemViews.values {
            label.layer.contentsScale = s
            label.setNeedsDisplay()
        }
    }

    var zoom: CGFloat { canvas.zoomScale }

    func toWorld(_ p: CGPoint) -> CGPoint {
        let z = canvas.zoomScale, o = canvas.contentOffset
        return CGPoint(x: (p.x + o.x) / z, y: (p.y + o.y) / z)
    }

    func toScreen(_ r: CGRect) -> CGRect {
        let z = canvas.zoomScale, o = canvas.contentOffset
        return CGRect(x: r.minX * z - o.x, y: r.minY * z - o.y, width: r.width * z, height: r.height * z)
    }

    private var visibleCenter: CGPoint {
        toWorld(CGPoint(x: canvas.bounds.width / 2, y: canvas.bounds.height / 2))
    }

    // MARK: Drawing changes, undo

    func canvasViewDrawingDidChange(_ canvasView: PKCanvasView) { markDirty() }

    func undo() { canvas.undoManager?.undo() }
    func redo() { canvas.undoManager?.redo() }

    private func setDrawing(_ new: PKDrawing, undoTo old: PKDrawing) {
        canvas.drawing = new
        canvas.undoManager?.registerUndo(withTarget: self) { c in c.setDrawing(old, undoTo: new) }
    }

    // MARK: Eraser (grows the longer you scrub)

    private var eraseStart: PKDrawing?
    private var erased = false
    private var lastErase: CGPoint = .zero
    private var eraseTravel: CGFloat = 0

    /// Radius in screen points: starts small and grows with the distance scrubbed in one stroke.
    private var eraserRadius: CGFloat { min(80, 6 + eraseTravel * 0.045) }

    @objc private func handleErase(_ g: ImmediatePan) {
        let screen = g.location(in: view)
        let world = toWorld(screen)
        switch g.state {
        case .began:
            eraseStart = canvas.drawing
            erased = false
            eraseTravel = 0
            lastErase = world
            erase(from: world, to: world)
        case .changed:
            eraseTravel += hypot(world.x - lastErase.x, world.y - lastErase.y) * canvas.zoomScale
            erase(from: lastErase, to: world)
            lastErase = world
        default:
            if erased, let start = eraseStart {
                let end = canvas.drawing
                canvas.undoManager?.registerUndo(withTarget: self) { c in c.setDrawing(start, undoTo: end) }
            }
            eraseStart = nil
            overlay.showEraser(at: nil, radius: 0)
            return
        }
        overlay.showEraser(at: screen, radius: eraserRadius)
    }

    private func erase(from a: CGPoint, to b: CGPoint) {
        let r = eraserRadius / canvas.zoomScale
        let box = CGRect(x: min(a.x, b.x), y: min(a.y, b.y), width: abs(a.x - b.x), height: abs(a.y - b.y))
            .insetBy(dx: -r - 30, dy: -r - 30)
        var changed = false
        var out: [PKStroke] = []
        for stroke in canvas.drawing.strokes {
            guard stroke.renderBounds.intersects(box), let pieces = split(stroke, a, b, r) else {
                out.append(stroke)
                continue
            }
            changed = true
            out.append(contentsOf: pieces)
        }
        if changed {
            erased = true
            canvas.drawing = PKDrawing(strokes: out)
        }
    }

    /// Cuts away the part of a stroke under the eraser path; nil if the stroke is untouched.
    private func split(_ stroke: PKStroke, _ a: CGPoint, _ b: CGPoint, _ r: CGFloat) -> [PKStroke]? {
        let inv = stroke.transform.inverted()
        let la = a.applying(inv), lb = b.applying(inv)
        var runs: [[PKStrokePoint]] = [[]]
        var hit = false
        for pt in stroke.path.interpolatedPoints(by: .distance(max(0.75, r / 4))) {
            let reach = r + pt.size.width * 0.35
            if distance(pt.location, la, lb) <= reach {
                hit = true
                if !(runs.last?.isEmpty ?? true) { runs.append([]) }
            } else {
                runs[runs.count - 1].append(pt)
            }
        }
        guard hit else { return nil }
        return runs.filter { $0.count > 1 }.map {
            PKStroke(ink: stroke.ink,
                     path: PKStrokePath(controlPoints: $0, creationDate: stroke.path.creationDate),
                     transform: stroke.transform,
                     mask: stroke.mask)
        }
    }

    private func distance(_ p: CGPoint, _ a: CGPoint, _ b: CGPoint) -> CGFloat {
        let dx = b.x - a.x, dy = b.y - a.y
        let len2 = dx * dx + dy * dy
        var t: CGFloat = 0
        if len2 > 0 { t = max(0, min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2)) }
        return hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy))
    }

    // MARK: Images and text

    func item(_ id: UUID) -> CanvasItem? { meta.items.first { $0.id == id } }

    private func addView(for item: CanvasItem) {
        let v: UIView
        switch item.kind {
        case .image:
            let iv = UIImageView(image: item.imageFile.flatMap { store.image($0, noteID) })
            iv.contentMode = .scaleToFill
            v = iv
        case .text:
            let l = UILabel()
            l.numberOfLines = 0
            l.text = item.text
            l.font = .systemFont(ofSize: item.fontSize ?? 20)
            l.textColor = UIColor(hex: item.color ?? "#1C1C1E")
            v = l
        }
        v.frame = item.frame
        itemsLayer.addSubview(v)
        itemViews[item.id] = v
    }

    func insertImage(_ image: UIImage, at world: CGPoint?) {
        guard let file = store.saveImage(image, noteID) else { return }
        let z = canvas.zoomScale
        var size = image.size
        let maxSide = min(canvas.bounds.width, canvas.bounds.height) * 0.55 / z
        let k = min(1, maxSide / max(size.width, size.height))
        size = CGSize(width: size.width * k, height: size.height * k)
        let c = world ?? visibleCenter
        let item = CanvasItem(kind: .image,
                              frame: CGRect(x: c.x - size.width / 2, y: c.y - size.height / 2,
                                            width: size.width, height: size.height),
                              imageFile: file)
        add(item)
    }

    func insertText(_ text: String, at world: CGPoint?) {
        let z = canvas.zoomScale
        let font = 20 / z
        let maxW = 460 / z
        let rect = (text as NSString).boundingRect(with: CGSize(width: maxW, height: .greatestFiniteMagnitude),
                                                    options: [.usesLineFragmentOrigin],
                                                    attributes: [.font: UIFont.systemFont(ofSize: font)],
                                                    context: nil)
        let size = CGSize(width: ceil(rect.width) + 2, height: ceil(rect.height) + 2)
        let c = world ?? visibleCenter
        let item = CanvasItem(kind: .text,
                              frame: CGRect(x: c.x - size.width / 2, y: c.y - size.height / 2,
                                            width: size.width, height: size.height),
                              text: text, fontSize: font, color: model.uiColor.hex)
        add(item)
    }

    private func add(_ item: CanvasItem) {
        meta.items.append(item)
        addView(for: item)
        sharpenText()
        overlay.selectedID = item.id
        markDirty()
    }

    func moveItem(_ id: UUID, to frame: CGRect) {
        guard let i = meta.items.firstIndex(where: { $0.id == id }) else { return }
        let old = meta.items[i].frame
        if meta.items[i].kind == .text, let f = meta.items[i].fontSize, old.width > 0 {
            meta.items[i].fontSize = f * frame.width / old.width
            (itemViews[id] as? UILabel)?.font = .systemFont(ofSize: meta.items[i].fontSize ?? f)
        }
        meta.items[i].frame = frame
        itemViews[id]?.frame = frame
        overlay.refresh()
    }

    func finishMove() {
        sharpenText()
        markDirty()
    }

    func deleteItem(_ id: UUID) {
        meta.items.removeAll { $0.id == id }
        itemViews.removeValue(forKey: id)?.removeFromSuperview()
        overlay.selectedID = nil
        markDirty()
    }

    func bringToFront(_ id: UUID) {
        guard let i = meta.items.firstIndex(where: { $0.id == id }) else { return }
        let it = meta.items.remove(at: i)
        meta.items.append(it)
        if let v = itemViews[id] { itemsLayer.bringSubviewToFront(v) }
        markDirty()
    }

    private func itemAt(_ screen: CGPoint) -> CanvasItem? {
        let w = toWorld(screen)
        return meta.items.last { $0.frame.contains(w) }
    }

    @objc private func handleLongPress(_ g: UILongPressGestureRecognizer) {
        guard g.state == .began else { return }
        if let it = itemAt(g.location(in: view)) {
            overlay.selectedID = it.id
            UIImpactFeedbackGenerator(style: .light).impactOccurred()
        }
    }

    @objc private func handleTap(_ g: UITapGestureRecognizer) {
        guard overlay.selectedID != nil else { return }
        overlay.selectedID = itemAt(g.location(in: view))?.id
    }

    func gestureRecognizer(_ g: UIGestureRecognizer, shouldRecognizeSimultaneouslyWith other: UIGestureRecognizer) -> Bool { true }

    // MARK: Paste and drop

    func paste() {
        let pb = UIPasteboard.general
        let inkType = PKAppleDrawingTypeIdentifier as String
        if let data = pb.data(forPasteboardType: inkType), let d = try? PKDrawing(data: data), !d.strokes.isEmpty {
            let c = visibleCenter
            let t = CGAffineTransform(translationX: c.x - d.bounds.midX, y: c.y - d.bounds.midY)
            let old = canvas.drawing
            setDrawing(old.appending(d.transformed(using: t)), undoTo: old)
            return
        }
        if pb.hasImages, let img = pb.image {
            insertImage(img, at: nil)
        } else if pb.hasStrings, let s = pb.string, !s.isEmpty {
            insertText(s, at: nil)
        } else if pb.hasURLs, let u = pb.url {
            insertText(u.absoluteString, at: nil)
        }
    }

    func dropInteraction(_ interaction: UIDropInteraction, canHandle session: UIDropSession) -> Bool {
        session.canLoadObjects(ofClass: UIImage.self) || session.canLoadObjects(ofClass: NSString.self)
    }

    func dropInteraction(_ interaction: UIDropInteraction, sessionDidUpdate session: UIDropSession) -> UIDropProposal {
        UIDropProposal(operation: .copy)
    }

    func dropInteraction(_ interaction: UIDropInteraction, performDrop session: UIDropSession) {
        let at = toWorld(session.location(in: view))
        if session.canLoadObjects(ofClass: UIImage.self) {
            _ = session.loadObjects(ofClass: UIImage.self) { objects in
                DispatchQueue.main.async { [weak self] in
                    for (i, o) in objects.enumerated() {
                        guard let img = o as? UIImage, let self else { continue }
                        let step = 24 / self.zoom * CGFloat(i)
                        self.insertImage(img, at: CGPoint(x: at.x + step, y: at.y + step))
                    }
                }
            }
        } else {
            _ = session.loadObjects(ofClass: NSString.self) { objects in
                DispatchQueue.main.async { [weak self] in
                    let text = objects.compactMap { $0 as? String }.joined(separator: "\n")
                    if !text.isEmpty { self?.insertText(text, at: at) }
                }
            }
        }
    }

    // MARK: Saving

    private func markDirty() {
        dirty = true
        scheduleSave()
    }

    private func scheduleSave() {
        saveWork?.cancel()
        let w = DispatchWorkItem { [weak self] in self?.saveNow() }
        saveWork = w
        DispatchQueue.main.asyncAfter(deadline: .now() + 1.0, execute: w)
    }

    func saveNow() {
        saveWork?.cancel()
        guard didPlace else { return }
        meta.offset = canvas.contentOffset
        meta.zoom = canvas.zoomScale
        if dirty {
            meta.updated = Date()
            store.saveDrawing(canvas.drawing, noteID)
            store.saveThumb(makeThumb(), noteID)
            dirty = false
        }
        store.saveMeta(meta)
    }

    private func makeThumb() -> UIImage {
        var bounds = canvas.drawing.bounds
        for it in meta.items { bounds = bounds.isNull ? it.frame : bounds.union(it.frame) }
        let size = CGSize(width: 400, height: 300)
        let format = UIGraphicsImageRendererFormat()
        format.scale = 2
        format.opaque = false
        return UIGraphicsImageRenderer(size: size, format: format).image { _ in
            guard !bounds.isNull, !bounds.isEmpty else { return }
            let b = bounds.insetBy(dx: -20, dy: -20)
            let k = min(size.width / b.width, size.height / b.height, 1.5)
            let origin = CGPoint(x: (size.width - b.width * k) / 2, y: (size.height - b.height * k) / 2)
            func map(_ r: CGRect) -> CGRect {
                CGRect(x: origin.x + (r.minX - b.minX) * k, y: origin.y + (r.minY - b.minY) * k,
                       width: r.width * k, height: r.height * k)
            }
            for it in meta.items {
                if it.kind == .image, let f = it.imageFile, let img = store.image(f, noteID) {
                    img.draw(in: map(it.frame))
                }
            }
            if !canvas.drawing.bounds.isNull {
                var ink = UIImage()
                UITraitCollection(userInterfaceStyle: .light).performAsCurrent {
                    ink = canvas.drawing.image(from: canvas.drawing.bounds, scale: k * 2)
                }
                ink.draw(in: map(canvas.drawing.bounds))
            }
        }
    }
}

/// A one-finger (or Pencil) pan that begins on touch-down, so the eraser works from the first contact.
final class ImmediatePan: UIGestureRecognizer {
    override func touchesBegan(_ touches: Set<UITouch>, with event: UIEvent) {
        if touches.count > 1 || numberOfTouches > 1 { state = .failed; return }
        state = .began
    }

    override func touchesMoved(_ touches: Set<UITouch>, with event: UIEvent) { state = .changed }
    override func touchesEnded(_ touches: Set<UITouch>, with event: UIEvent) { state = .ended }
    override func touchesCancelled(_ touches: Set<UITouch>, with event: UIEvent) { state = .cancelled }
}
