import SwiftUI

struct NotesListView: View {
    @EnvironmentObject var store: NoteStore
    @State private var path: [UUID] = []
    @State private var renameID: UUID?
    @State private var renameText = ""
    @State private var deleteID: UUID?

    private let columns = [GridItem(.adaptive(minimum: 200, maximum: 280), spacing: 20)]

    var body: some View {
        NavigationStack(path: $path) {
            ScrollView {
                LazyVGrid(columns: columns, spacing: 24) {
                    ForEach(store.notes) { note in
                        Button { path.append(note.id) } label: { NoteCard(note: note) }
                            .buttonStyle(.plain)
                            .contextMenu {
                                Button { renameText = note.title; renameID = note.id } label: {
                                    Label("Rename", systemImage: "pencil")
                                }
                                Button(role: .destructive) { deleteID = note.id } label: {
                                    Label("Delete", systemImage: "trash")
                                }
                            }
                    }
                }
                .padding(24)
            }
            .overlay {
                if store.notes.isEmpty {
                    ContentUnavailableView("No notes yet", systemImage: "pencil.tip",
                                           description: Text("Tap + to start a new canvas."))
                }
            }
            .navigationTitle("Notes")
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                    Button { path.append(store.create().id) } label: {
                        Image(systemName: "plus")
                    }
                    .keyboardShortcut("n", modifiers: .command)
                }
            }
            .navigationDestination(for: UUID.self) { id in
                EditorView(store: store, noteID: id)
            }
            .alert("Rename note", isPresented: Binding(get: { renameID != nil }, set: { if !$0 { renameID = nil } })) {
                TextField("Title", text: $renameText)
                Button("Save") {
                    if let id = renameID { store.rename(id, to: renameText.isEmpty ? "Untitled" : renameText) }
                    renameID = nil
                }
                Button("Cancel", role: .cancel) { renameID = nil }
            }
            .confirmationDialog("Delete this note?", isPresented: Binding(get: { deleteID != nil }, set: { if !$0 { deleteID = nil } }), titleVisibility: .visible) {
                Button("Delete", role: .destructive) {
                    if let id = deleteID { store.delete(id) }
                    deleteID = nil
                }
            } message: {
                Text("This can't be undone.")
            }
        }
    }
}

private struct NoteCard: View {
    @EnvironmentObject var store: NoteStore
    let note: NoteMeta

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            ZStack {
                Color(uiColor: UIColor(hex: note.background))
                if let img = UIImage(contentsOfFile: store.thumbURL(note.id).path) {
                    Image(uiImage: img).resizable().scaledToFit().padding(10)
                }
            }
            .aspectRatio(4 / 3, contentMode: .fit)
            .clipShape(RoundedRectangle(cornerRadius: 12))
            .overlay(RoundedRectangle(cornerRadius: 12).stroke(.quaternary, lineWidth: 1))
            .shadow(color: .black.opacity(0.08), radius: 6, y: 2)

            Text(note.title).font(.headline).lineLimit(1)
            Text(note.updated, format: .dateTime.month().day().hour().minute())
                .font(.caption).foregroundStyle(.secondary)
        }
        .contentShape(Rectangle())
    }
}
