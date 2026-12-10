import Foundation
import UIKit
import PencilKit

enum PaperPattern: String, Codable, CaseIterable, Identifiable {
    case blank, grid, dots, ruled
    var id: String { rawValue }
    var label: String {
        switch self {
        case .blank: return "Blank"
        case .grid: return "Grid"
        case .dots: return "Dots"
        case .ruled: return "Ruled"
        }
    }
}

/// An image or a block of text placed on the canvas, in canvas (drawing) coordinates.
struct CanvasItem: Codable, Identifiable, Equatable {
    enum Kind: String, Codable { case image, text }
    var id = UUID()
    var kind: Kind
    var frame: CGRect
    var text: String?
    var fontSize: CGFloat?
    var color: String?
    var imageFile: String?
}

struct NoteMeta: Codable, Identifiable, Equatable {
    var id: UUID
    var title: String
    var updated: Date
    var background: String
    var pattern: PaperPattern
    var items: [CanvasItem]
    var offset: CGPoint?
    var zoom: CGFloat?
}

/// Each note is a folder in Documents/Notes: meta.json, drawing.data, thumb.png and its images.
final class NoteStore: ObservableObject {
    @Published private(set) var notes: [NoteMeta] = []
    let root: URL

    init() {
        let docs = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]
        root = docs.appendingPathComponent("Notes", isDirectory: true)
        try? FileManager.default.createDirectory(at: root, withIntermediateDirectories: true)
        load()
    }

    func dir(_ id: UUID) -> URL { root.appendingPathComponent(id.uuidString, isDirectory: true) }

    func load() {
        let fm = FileManager.default
        let folders = (try? fm.contentsOfDirectory(at: root, includingPropertiesForKeys: nil)) ?? []
        let decoder = JSONDecoder()
        notes = folders.compactMap { url in
            guard let data = try? Data(contentsOf: url.appendingPathComponent("meta.json")) else { return nil }
            return try? decoder.decode(NoteMeta.self, from: data)
        }
        .sorted { $0.updated > $1.updated }
    }

    func meta(_ id: UUID) -> NoteMeta? { notes.first { $0.id == id } }

    @discardableResult
    func create() -> NoteMeta {
        let d = UserDefaults.standard
        let note = NoteMeta(
            id: UUID(),
            title: "Untitled",
            updated: Date(),
            background: d.string(forKey: "lastBackground") ?? "#FFFFFF",
            pattern: PaperPattern(rawValue: d.string(forKey: "lastPattern") ?? "") ?? .blank,
            items: []
        )
        try? FileManager.default.createDirectory(at: dir(note.id), withIntermediateDirectories: true)
        saveMeta(note)
        return note
    }

    func saveMeta(_ meta: NoteMeta) {
        try? FileManager.default.createDirectory(at: dir(meta.id), withIntermediateDirectories: true)
        if let data = try? JSONEncoder().encode(meta) {
            try? data.write(to: dir(meta.id).appendingPathComponent("meta.json"), options: .atomic)
        }
        if let i = notes.firstIndex(where: { $0.id == meta.id }) {
            notes[i] = meta
        } else {
            notes.append(meta)
        }
        notes.sort { $0.updated > $1.updated }
        removeUnusedImages(meta)
    }

    func rename(_ id: UUID, to title: String) {
        guard var m = meta(id) else { return }
        m.title = title
        saveMeta(m)
    }

    func delete(_ id: UUID) {
        try? FileManager.default.removeItem(at: dir(id))
        notes.removeAll { $0.id == id }
    }

    // MARK: Drawing

    func drawing(_ id: UUID) -> PKDrawing {
        guard let data = try? Data(contentsOf: dir(id).appendingPathComponent("drawing.data")),
              let drawing = try? PKDrawing(data: data) else { return PKDrawing() }
        return drawing
    }

    func saveDrawing(_ drawing: PKDrawing, _ id: UUID) {
        try? drawing.dataRepresentation().write(to: dir(id).appendingPathComponent("drawing.data"), options: .atomic)
    }

    // MARK: Images

    func saveImage(_ image: UIImage, _ id: UUID) -> String? {
        let img = image.scaledDown(maxSide: 2400)
        let name = UUID().uuidString
        let fileName: String
        let data: Data?
        if img.hasAlpha {
            fileName = name + ".png"
            data = img.pngData()
        } else {
            fileName = name + ".jpg"
            data = img.jpegData(compressionQuality: 0.9)
        }
        guard let data else { return nil }
        do {
            try data.write(to: dir(id).appendingPathComponent(fileName), options: .atomic)
            return fileName
        } catch {
            return nil
        }
    }

    func image(_ file: String, _ id: UUID) -> UIImage? {
        UIImage(contentsOfFile: dir(id).appendingPathComponent(file).path)
    }

    private func removeUnusedImages(_ meta: NoteMeta) {
        let used = Set(meta.items.compactMap(\.imageFile))
        let files = (try? FileManager.default.contentsOfDirectory(atPath: dir(meta.id).path)) ?? []
        for f in files where (f.hasSuffix(".jpg") || f.hasSuffix(".png")) && f != "thumb.png" && !used.contains(f) {
            try? FileManager.default.removeItem(at: dir(meta.id).appendingPathComponent(f))
        }
    }

    // MARK: Thumbnails

    func thumbURL(_ id: UUID) -> URL { dir(id).appendingPathComponent("thumb.png") }

    func saveThumb(_ image: UIImage, _ id: UUID) {
        try? image.pngData()?.write(to: thumbURL(id), options: .atomic)
        objectWillChange.send()
    }
}

extension UIImage {
    var hasAlpha: Bool {
        guard let a = cgImage?.alphaInfo else { return false }
        return a == .first || a == .last || a == .premultipliedFirst || a == .premultipliedLast
    }

    func scaledDown(maxSide: CGFloat) -> UIImage {
        let px = CGSize(width: size.width * scale, height: size.height * scale)
        let longest = max(px.width, px.height)
        guard longest > maxSide else { return self }
        let k = maxSide / longest
        let target = CGSize(width: px.width * k, height: px.height * k)
        let format = UIGraphicsImageRendererFormat()
        format.scale = 1
        format.opaque = !hasAlpha
        return UIGraphicsImageRenderer(size: target, format: format).image { _ in
            draw(in: CGRect(origin: .zero, size: target))
        }
    }
}

extension UIColor {
    convenience init(hex: String) {
        var s = hex.trimmingCharacters(in: .whitespacesAndNewlines)
        if s.hasPrefix("#") { s.removeFirst() }
        var v: UInt64 = 0
        Scanner(string: s).scanHexInt64(&v)
        if s.count == 8 {
            self.init(red: CGFloat((v >> 24) & 0xFF) / 255, green: CGFloat((v >> 16) & 0xFF) / 255,
                      blue: CGFloat((v >> 8) & 0xFF) / 255, alpha: CGFloat(v & 0xFF) / 255)
        } else {
            self.init(red: CGFloat((v >> 16) & 0xFF) / 255, green: CGFloat((v >> 8) & 0xFF) / 255,
                      blue: CGFloat(v & 0xFF) / 255, alpha: 1)
        }
    }

    var hex: String {
        var r: CGFloat = 0, g: CGFloat = 0, b: CGFloat = 0, a: CGFloat = 0
        getRed(&r, green: &g, blue: &b, alpha: &a)
        func c(_ x: CGFloat) -> Int { Int((min(max(x, 0), 1) * 255).rounded()) }
        return String(format: "#%02X%02X%02X", c(r), c(g), c(b))
    }

    var luminance: CGFloat {
        var r: CGFloat = 0, g: CGFloat = 0, b: CGFloat = 0, a: CGFloat = 0
        getRed(&r, green: &g, blue: &b, alpha: &a)
        return 0.299 * r + 0.587 * g + 0.114 * b
    }
}
