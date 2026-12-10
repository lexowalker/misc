import UIKit

/// Draws the paper colour and its pattern for whatever part of the infinite canvas is on screen.
final class PaperView: UIView {
    var background: UIColor = .white
    var pattern: PaperPattern = .blank
    var offset: CGPoint = .zero
    var zoom: CGFloat = 1

    override init(frame: CGRect) {
        super.init(frame: frame)
        isUserInteractionEnabled = false
        contentMode = .redraw
    }

    required init?(coder: NSCoder) { fatalError() }

    override func draw(_ rect: CGRect) {
        guard let ctx = UIGraphicsGetCurrentContext() else { return }
        background.setFill()
        ctx.fill(bounds)
        guard pattern != .blank else { return }

        let dark = background.luminance < 0.5
        // Spacing in canvas units; doubled when zoomed far out so the pattern never turns to mush.
        var spacing: CGFloat = pattern == .ruled ? 34 : 30
        let minStep: CGFloat = pattern == .dots ? 14 : 9
        while spacing * zoom < minStep { spacing *= 2 }
        let step = spacing * zoom

        let firstX = ceil(offset.x / step) * step - offset.x
        let firstY = ceil(offset.y / step) * step - offset.y
        let hair = 1 / max(traitCollection.displayScale, 1)

        switch pattern {
        case .grid:
            let c = dark ? UIColor(white: 1, alpha: 0.14) : UIColor(white: 0, alpha: 0.11)
            c.setStroke()
            let path = UIBezierPath()
            var x = firstX
            while x <= bounds.width { path.move(to: CGPoint(x: x, y: 0)); path.addLine(to: CGPoint(x: x, y: bounds.height)); x += step }
            var y = firstY
            while y <= bounds.height { path.move(to: CGPoint(x: 0, y: y)); path.addLine(to: CGPoint(x: bounds.width, y: y)); y += step }
            path.lineWidth = max(hair, 1)
            path.stroke()

        case .ruled:
            let c = dark ? UIColor(red: 0.55, green: 0.7, blue: 0.95, alpha: 0.28)
                         : UIColor(red: 0.42, green: 0.62, blue: 0.88, alpha: 0.45)
            c.setStroke()
            let path = UIBezierPath()
            var y = firstY
            while y <= bounds.height { path.move(to: CGPoint(x: 0, y: y)); path.addLine(to: CGPoint(x: bounds.width, y: y)); y += step }
            path.lineWidth = max(hair, 1)
            path.stroke()

        case .dots:
            let c = dark ? UIColor(white: 1, alpha: 0.3) : UIColor(white: 0, alpha: 0.26)
            c.setFill()
            let r = max(0.9, min(2.2, 1.3 * zoom))
            var y = firstY
            while y <= bounds.height {
                var x = firstX
                while x <= bounds.width {
                    ctx.addEllipse(in: CGRect(x: x - r, y: y - r, width: r * 2, height: r * 2))
                    x += step
                }
                y += step
            }
            ctx.fillPath()

        case .blank:
            break
        }
    }
}

/// Sits above the ink. Shows the selected image or text with move, resize, bring-forward and delete,
/// plus the eraser's ring. It only takes touches on those controls, so everything else reaches the canvas.
final class SelectionOverlay: UIView {
    weak var controller: CanvasController?
    var selectedID: UUID? { didSet { refresh() } }

    private let box = UIView()
    private let border = CAShapeLayer()
    private let handle = UIView()
    private let bar = UIStackView()
    private let ring = UIView()

    private var startFrame: CGRect = .zero

    override init(frame: CGRect) {
        super.init(frame: frame)
        backgroundColor = .clear

        border.strokeColor = UIColor.systemBlue.cgColor
        border.fillColor = UIColor.systemBlue.withAlphaComponent(0.04).cgColor
        border.lineWidth = 1.5
        border.lineDashPattern = [6, 4]
        box.layer.addSublayer(border)
        box.addGestureRecognizer(UIPanGestureRecognizer(target: self, action: #selector(move(_:))))
        addSubview(box)

        handle.bounds = CGRect(x: 0, y: 0, width: 26, height: 26)
        handle.backgroundColor = .white
        handle.layer.cornerRadius = 13
        handle.layer.borderColor = UIColor.systemBlue.cgColor
        handle.layer.borderWidth = 2
        handle.layer.shadowOpacity = 0.15
        handle.layer.shadowRadius = 3
        handle.layer.shadowOffset = .zero
        handle.addGestureRecognizer(UIPanGestureRecognizer(target: self, action: #selector(resize(_:))))
        addSubview(handle)

        bar.axis = .horizontal
        bar.spacing = 0
        bar.backgroundColor = UIColor.secondarySystemBackground
        bar.layer.cornerRadius = 12
        bar.layer.shadowOpacity = 0.15
        bar.layer.shadowRadius = 8
        bar.layer.shadowOffset = CGSize(width: 0, height: 2)
        bar.addArrangedSubview(button("square.3.layers.3d.top.filled", #selector(front)))
        bar.addArrangedSubview(button("trash", #selector(remove), tint: .systemRed))
        addSubview(bar)

        ring.isUserInteractionEnabled = false
        ring.layer.borderColor = UIColor(white: 0.4, alpha: 0.7).cgColor
        ring.layer.borderWidth = 1.5
        ring.backgroundColor = UIColor(white: 0.5, alpha: 0.08)
        ring.isHidden = true
        addSubview(ring)

        refresh()
    }

    required init?(coder: NSCoder) { fatalError() }

    private func button(_ symbol: String, _ action: Selector, tint: UIColor = .label) -> UIButton {
        let b = UIButton(type: .system)
        b.setImage(UIImage(systemName: symbol), for: .normal)
        b.tintColor = tint
        b.addTarget(self, action: action, for: .touchUpInside)
        b.widthAnchor.constraint(equalToConstant: 48).isActive = true
        b.heightAnchor.constraint(equalToConstant: 44).isActive = true
        return b
    }

    override func point(inside point: CGPoint, with event: UIEvent?) -> Bool {
        guard selectedID != nil else { return false }
        return box.frame.insetBy(dx: -6, dy: -6).contains(point)
            || handle.frame.insetBy(dx: -12, dy: -12).contains(point)
            || bar.frame.contains(point)
    }

    func refresh() {
        guard let id = selectedID, let c = controller, let item = c.item(id) else {
            box.isHidden = true; handle.isHidden = true; bar.isHidden = true
            return
        }
        let r = c.toScreen(item.frame)
        box.isHidden = false; handle.isHidden = false; bar.isHidden = false
        box.frame = r
        border.path = UIBezierPath(rect: box.bounds).cgPath
        border.frame = box.bounds
        handle.center = CGPoint(x: r.maxX, y: r.maxY)
        let size = bar.systemLayoutSizeFitting(UIView.layoutFittingCompressedSize)
        var y = r.minY - size.height - 12
        if y < 8 { y = r.maxY + 20 }
        bar.frame = CGRect(x: r.midX - size.width / 2, y: y, width: size.width, height: size.height)
    }

    func showEraser(at p: CGPoint?, radius: CGFloat) {
        guard let p else { ring.isHidden = true; return }
        ring.isHidden = false
        ring.bounds = CGRect(x: 0, y: 0, width: radius * 2, height: radius * 2)
        ring.layer.cornerRadius = radius
        ring.center = p
    }

    @objc private func move(_ g: UIPanGestureRecognizer) {
        guard let id = selectedID, let c = controller, let item = c.item(id) else { return }
        if g.state == .began { startFrame = item.frame }
        let t = g.translation(in: self)
        let f = startFrame.offsetBy(dx: t.x / c.zoom, dy: t.y / c.zoom)
        c.moveItem(id, to: f)
        if g.state == .ended || g.state == .cancelled { c.finishMove() }
    }

    @objc private func resize(_ g: UIPanGestureRecognizer) {
        guard let id = selectedID, let c = controller, let item = c.item(id) else { return }
        if g.state == .began { startFrame = item.frame }
        let t = g.translation(in: self)
        let w = max(24 / c.zoom, startFrame.width + t.x / c.zoom)
        let h = w * startFrame.height / max(startFrame.width, 0.001)
        c.moveItem(id, to: CGRect(x: startFrame.minX, y: startFrame.minY, width: w, height: h))
        if g.state == .ended || g.state == .cancelled { c.finishMove() }
    }

    @objc private func front() {
        if let id = selectedID { controller?.bringToFront(id) }
    }

    @objc private func remove() {
        if let id = selectedID { controller?.deleteItem(id) }
    }
}
