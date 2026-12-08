import SwiftUI
import UniformTypeIdentifiers

/// Create → Import CSV, file pick → parse → map (if needed) → preview → import.
struct CSVImportView: View {
    @State private var viewModel: CSVImportViewModel
    @State private var showsFileImporter = false
    @Environment(\.themeColors) private var colors
    @Environment(\.appEnvironment) private var appEnvironment

    private let embeddedInTradeEntryHub: Bool
    private let data: DataEnvironment?

    init(
        data: DataEnvironment,
        embeddedInTradeEntryHub: Bool = false,
        onDismiss: @escaping () -> Void
    ) {
        self.embeddedInTradeEntryHub = embeddedInTradeEntryHub
        self.data = data
        _viewModel = State(
            initialValue: CSVImportViewModel(
                trades: data.trades,
                session: data.session,
                detailCache: data.detailCache,
                uploadService: data.uploadService,
                objectStorage: data.objectStorage,
                onDismiss: {
                    CSVImportPresentationGuard.leaveFlow()
                    onDismiss()
                }
            )
        )
    }

    init(viewModel: CSVImportViewModel, data: DataEnvironment, embeddedInTradeEntryHub: Bool = false) {
        self.embeddedInTradeEntryHub = embeddedInTradeEntryHub
        self.data = data
        _viewModel = State(initialValue: viewModel)
    }

#if DEBUG
    /// Fixture-driven screenshot tests inject a preconfigured view model without ``DataEnvironment``.
    init(screenshotViewModel viewModel: CSVImportViewModel, embeddedInTradeEntryHub: Bool = false) {
        self.embeddedInTradeEntryHub = embeddedInTradeEntryHub
        self.data = nil
        _viewModel = State(initialValue: viewModel)
    }
#endif

    var body: some View {
        Group {
            switch viewModel.phase {
            case .chooseFile:
                chooseFile
            case .parsing, .importing:
                ExperienceLoadingOverlay(
                    message: viewModel.phase == .parsing ? "Reading CSV…" : "Importing trades…"
                )
            case .mapping:
                CSVImportMappingView(viewModel: viewModel)
            case .preview:
                if let data {
                    CSVImportPreviewView(viewModel: viewModel, data: data)
                }
            case .result(let result):
                CSVImportResultView(
                    result: result,
                    onDone: viewModel.dismiss,
                    onAgain: viewModel.resetToChooser
                )
            case .failed(let message):
                ExperienceErrorState(
                    title: "Couldn't import CSV",
                    message: message,
                    onRetry: viewModel.resetToChooser
                )
            }
        }
        .experienceScreenBackground()
        .modifier(CSVImportChromeModifier(
            embeddedInTradeEntryHub: embeddedInTradeEntryHub,
            onClose: { viewModel.dismiss() }
        ))
        .sheet(isPresented: $showsFileImporter) {
            CSVDocumentPicker(
                contentTypes: viewModel.acceptedContentTypes,
                onPick: { url in
                    showsFileImporter = false
                    let read = CSVPickedFileReader.read(url)
                    switch read {
                    case .success(let file):
                        viewModel.ingestPickedFile(data: file.data, fileName: file.name)
                    case .failure:
                        viewModel.fail("Unable to read this CSV file.")
                    }
                },
                onCancel: {
                    showsFileImporter = false
                }
            )
            .ignoresSafeArea()
        }
        .onAppear {
            CSVImportPresentationGuard.enterFlow()
        }
        .task { viewModel.loadAccountsIfNeeded() }
        .accessibilityIdentifier("csvImport.root")
    }

    private var chooseFile: some View {
        Form {
            Section {
                VStack(alignment: .leading, spacing: ExperienceSpacing.xxs) {
                    Text("Import Trades")
                        .experienceStyle(.headline, color: colors.primaryText)

                    Text("Import trades from a supported CSV file.")
                        .experienceStyle(.footnote, color: colors.secondaryText)

                    Text("Supported CSV exports:")
                        .font(ExperienceTypography.caption.weight(.semibold))
                        .foregroundStyle(colors.secondaryText)

                    Text(
                        "Supports CSV exports from Tradovate and TradeZella, plus NinjaTrader-style and generic CSV formats."
                    )
                    .experienceStyle(.footnote, color: colors.secondaryText)
                    .fixedSize(horizontal: false, vertical: true)

                    Button {
                        ExperienceHaptics.play(.selection)
                        showsFileImporter = true
                    } label: {
                        SettingsNavigationRow(
                            title: "Choose CSV File",
                            systemImage: "doc.text"
                        )
                    }
                    .buttonStyle(.experiencePlain)
                    .padding(.top, ExperienceSpacing.xs)
                    .accessibilityIdentifier("csvImport.chooseFile")
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(.vertical, ExperienceSpacing.xxs)
            }
        }
        .listSectionSpacing(ExperienceSpacing.xs)
        .scrollDismissesKeyboard(.interactively)
        .experienceTradeTraxsFormStyle(pageBackground: false)
    }
}

/// Reads a document-picker URL while its security scope is still valid.
/// The bytes are copied before the importer callback returns.
nonisolated enum CSVPickedFileReader {
    struct File: Sendable {
        var name: String
        var data: Data
    }

    static func read(_ url: URL) -> Result<File, Error> {
        #if DEBUG
        print("[CSV] picker returned")
        #endif
        let scoped = url.startAccessingSecurityScopedResource()
        #if DEBUG
        print("[CSV] access acquired")
        #endif
        defer {
            if scoped {
                url.stopAccessingSecurityScopedResource()
            }
        }
        do {
            let data = try Data(contentsOf: url)
            #if DEBUG
            print("[CSV] bytes read count=\(data.count)")
            #endif
            #if DEBUG
            CSVRawFileDiagnostics.logAfterRead(data: data, url: url, securityScopedAccess: scoped)
            #endif
            let name = url.lastPathComponent
            return .success(File(name: name.isEmpty ? "import.csv" : name, data: data))
        } catch {
            return .failure(error)
        }
    }
}

private struct CSVImportChromeModifier: ViewModifier {
    let embeddedInTradeEntryHub: Bool
    let onClose: () -> Void

    func body(content: Content) -> some View {
        if embeddedInTradeEntryHub {
            content
        } else {
            content
                .experienceNavigationTitle("Import CSV")
                .toolbar {
                    ToolbarItem(placement: .cancellationAction) {
                        Button("Close", action: onClose)
                    }
                }
        }
    }
}
