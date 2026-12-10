import SwiftUI
import PhotosUI

enum Tool { case pen, eraser, lasso }

/// Settings shared by the SwiftUI toolbar and the UIKit canvas.
final class EditorModel: ObservableObject {
    @Published var tool: Tool = .pen { didSet { controller?.applyTool() } }
    @Published var color: Color { didSet { controller?.applyTool(); savePen() } }
    @Published var width: CGFloat { didSet { controller?.applyTool(); savePen() } }
    @Published var background: Color { didSet { controller?.applyPaper() } }
    @Published var pattern: PaperPattern { didSet { controller?.applyPaper() } }
    @Published var title: String { didSet { controller?.setTitle(title) } }
    weak var controller: CanvasController?

    init(meta: NoteMeta?) {
        let d = UserDefaults.standard
        color = Color(uiColor: UIColor(hex: d.string(forKey: "penColor") ?? "#1C1C1E"))
        width = (d.object(forKey: "penWidth") as? Double).map { CGFloat($0) } ?? 3
        background = Color(uiColor: UIColor(hex: meta?.background ?? "#FFFFFF"))
        pattern = meta?.pattern ?? .blank
        title = meta?.title ?? "Untitled"
    }

    var uiColor: UIColor { UIColor(color) }
    var uiBackground: UIColor { UIColor(background) }

    private func savePen() {
        UserDefaults.standard.set(uiColor.hex, forKey: "penColor")
        UserDefaults.standard.set(Double(width), forKey: "penWidth")
    }
}

struct EditorView: View {
    let store: NoteStore
    let noteID: UUID
    @StateObject private var editor: EditorModel
    @Environment(\.scenePhase) private var phase
    @State private var showPen = false
    @State private var showPaper = false
    @State private var photo: PhotosPickerItem?

    init(store: NoteStore, noteID: UUID) {
        self.store = store
        self.noteID = noteID
        _editor = StateObject(wrappedValue: EditorModel(meta: store.meta(noteID)))
    }

    var body: some View {
        CanvasRepresentable(store: store, noteID: noteID, editor: editor)
            .ignoresSafeArea(edges: .bottom)
            .navigationBarTitleDisplayMode(.inline)
            .toolbarBackground(.visible, for: .navigationBar)
            .toolbar {
                ToolbarItemGroup(placement: .topBarLeading) {
                    Button { editor.controller?.undo() } label: { Image(systemName: "arrow.uturn.backward") }
                        .keyboardShortcut("z", modifiers: .command)
                    Button { editor.controller?.redo() } label: { Image(systemName: "arrow.uturn.forward") }
                        .keyboardShortcut("z", modifiers: [.command, .shift])
                }
                ToolbarItem(placement: .principal) {
                    TextField("Title", text: $editor.title)
                        .font(.headline)
                        .multilineTextAlignment(.center)
                        .frame(minWidth: 160, maxWidth: 320)
                        .submitLabel(.done)
                }
                ToolbarItemGroup(placement: .topBarTrailing) {
                    toolButton(.pen, "pencil.tip")
                    toolButton(.eraser, "eraser")
                    toolButton(.lasso, "lasso")

                    Button { showPen = true } label: {
                        Circle().fill(editor.color)
                            .frame(width: 24, height: 24)
                            .overlay(Circle().stroke(.secondary, lineWidth: 1))
                    }
                    .popover(isPresented: $showPen) { PenPanel(editor: editor) }

                    Button { showPaper = true } label: { Image(systemName: "square.grid.3x3") }
                        .popover(isPresented: $showPaper) { PaperPanel(editor: editor) }

                    PhotosPicker(selection: $photo, matching: .images) { Image(systemName: "photo") }

                    Button { editor.controller?.paste() } label: { Image(systemName: "doc.on.clipboard") }
                        .keyboardShortcut("v", modifiers: .command)
                }
            }
            .onChange(of: photo) { _, item in
                guard let item else { return }
                Task {
                    if let data = try? await item.loadTransferable(type: Data.self), let img = UIImage(data: data) {
                        await MainActor.run { editor.controller?.insertImage(img, at: nil) }
                    }
                    await MainActor.run { photo = nil }
                }
            }
            .onChange(of: phase) { _, p in
                if p != .active { editor.controller?.saveNow() }
            }
            .onDisappear { editor.controller?.saveNow() }
    }

    private func toolButton(_ t: Tool, _ symbol: String) -> some View {
        Button { editor.tool = t } label: {
            Image(systemName: symbol)
                .font(.system(size: 17, weight: editor.tool == t ? .bold : .regular))
                .foregroundStyle(editor.tool == t ? Color.accentColor : Color.secondary)
                .frame(width: 34, height: 34)
                .background(editor.tool == t ? Color.accentColor.opacity(0.15) : .clear, in: Circle())
        }
    }
}

private let inkColors: [String] = [
    "#1C1C1E", "#FFFFFF", "#8E8E93", "#E5484D", "#F76B15", "#FFC53D",
    "#30A46C", "#12A594", "#0090FF", "#3E63DD", "#8E4EC6", "#D6409F",
]

private let paperColors: [String] = [
    "#FFFFFF", "#FBF8F1", "#F3F0E6", "#EAF2FB", "#EEF6EE", "#FDF0F3",
    "#2B2D31", "#1C1C1E", "#14213D", "#1F3B2D", "#3A2E2A", "#000000",
]

private struct Swatches: View {
    let hexes: [String]
    @Binding var selection: Color

    var body: some View {
        LazyVGrid(columns: Array(repeating: GridItem(.fixed(36), spacing: 10), count: 6), spacing: 10) {
            ForEach(hexes, id: \.self) { hex in
                let c = Color(uiColor: UIColor(hex: hex))
                let picked = UIColor(selection).hex == hex
                Button { selection = c } label: {
                    Circle().fill(c)
                        .frame(width: 32, height: 32)
                        .overlay(Circle().stroke(Color.secondary.opacity(0.4), lineWidth: 1))
                        .overlay(Circle().stroke(Color.accentColor, lineWidth: picked ? 3 : 0).padding(-4))
                }
                .buttonStyle(.plain)
            }
        }
    }
}

private struct PenPanel: View {
    @ObservedObject var editor: EditorModel

    var body: some View {
        VStack(alignment: .leading, spacing: 18) {
            Swatches(hexes: inkColors, selection: $editor.color)
            ColorPicker("Custom color", selection: $editor.color, supportsOpacity: false)
            VStack(alignment: .leading, spacing: 6) {
                Text("Thickness").font(.subheadline).foregroundStyle(.secondary)
                HStack(spacing: 14) {
                    Slider(value: $editor.width, in: 1...24)
                    Capsule().fill(editor.color)
                        .frame(width: 44, height: max(1, editor.width))
                        .frame(width: 44, height: 26)
                }
            }
        }
        .padding(20)
        .frame(width: 300)
    }
}

private struct PaperPanel: View {
    @ObservedObject var editor: EditorModel

    var body: some View {
        VStack(alignment: .leading, spacing: 18) {
            Picker("Paper", selection: $editor.pattern) {
                ForEach(PaperPattern.allCases) { Text($0.label).tag($0) }
            }
            .pickerStyle(.segmented)
            Swatches(hexes: paperColors, selection: $editor.background)
            ColorPicker("Custom background", selection: $editor.background, supportsOpacity: false)
        }
        .padding(20)
        .frame(width: 300)
    }
}

struct CanvasRepresentable: UIViewControllerRepresentable {
    let store: NoteStore
    let noteID: UUID
    let editor: EditorModel

    func makeUIViewController(context: Context) -> CanvasController {
        let c = CanvasController(store: store, noteID: noteID, model: editor)
        editor.controller = c
        return c
    }

    func updateUIViewController(_ controller: CanvasController, context: Context) {}
}
