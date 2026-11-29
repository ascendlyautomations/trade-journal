import SwiftUI

/// Chevron-only back (no previous-screen title text). Same arrow styling and swipe-back as ``ExperienceArrowBackButton``.
struct ExperienceChevronOnlyBackNavigationChrome: ViewModifier {
    @Environment(\.dismiss) private var dismiss

    func body(content: Content) -> some View {
        content
            .navigationBarBackButtonHidden(true)
            .experienceArrowBackToolbarButton(action: dismiss.callAsFunction)
            .navigationInteractivePopFromLeadingEdgeOnly()
    }
}

/// Stack-level policy so custom back (unsaved guards, DM selection Cancel) is not doubled.
enum ExperiencePushedBackChromePolicy {
    /// Dashboard-derived pushes: chevron-only (Trades, Reports, Psychology, Trading Rules, etc.).
    static func wrapsHome(_ route: HomeRoute) -> Bool {
        switch route {
        case .otherProfile, .settings, .room:
            return false
        default:
            return true
        }
    }

    /// Social feed: keep system back titles when returning to Feed; chevron-only on content detail.
    static func wrapsFeed(_ route: FeedRoute) -> Bool {
        switch route {
        case .profile, .story, .explore, .rooms, .settings, .room:
            return false
        default:
            return true
        }
    }

    /// DM threads: chevron-only. Settings opened from Messages keeps system labeled back.
    static func wrapsMessages(_ route: MessagesRoute) -> Bool {
        switch route {
        case .settings, .thread, .room, .profile:
            return false
        default:
            return true
        }
    }

    /// Profile tab: Settings hierarchy uses system labeled back (Profile → Settings → subpages).
    static func wrapsProfile(_ route: ProfileRoute) -> Bool {
        switch route {
        case .settings, .otherProfile, .room:
            return false
        default:
            return true
        }
    }
}

extension View {
    func experienceChevronOnlyBackNavigationChrome() -> some View {
        modifier(ExperienceChevronOnlyBackNavigationChrome())
    }

    /// Feed stack detail pushes, chevron-only back (no previous-screen "Feed" title).
    func feedPushedDetailNavigationChrome() -> some View {
        experienceChevronOnlyBackNavigationChrome()
    }

    @ViewBuilder
    func experienceChevronOnlyBackNavigationChrome(when enabled: Bool) -> some View {
        if enabled {
            experienceChevronOnlyBackNavigationChrome()
        } else {
            self
        }
    }
}
