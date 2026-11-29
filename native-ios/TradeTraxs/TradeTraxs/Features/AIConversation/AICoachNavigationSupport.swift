import Foundation

enum AICoachNavigationSupport {
    /// Pops the current Home stack frame, then opens another coach (avoids duplicate AI screens).
    static func switchCoach(to route: HomeRoute, navigationCoordinator: NavigationCoordinator) {
        navigationCoordinator.pop()
        navigationCoordinator.pushHome(route)
    }
}