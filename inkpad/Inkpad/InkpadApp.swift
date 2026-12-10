import SwiftUI

@main
struct InkpadApp: App {
    @StateObject private var store = NoteStore()

    var body: some Scene {
        WindowGroup {
            NotesListView()
                .environmentObject(store)
        }
    }
}
