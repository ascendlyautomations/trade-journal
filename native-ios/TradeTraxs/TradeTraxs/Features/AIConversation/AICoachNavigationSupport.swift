import Foundation

enum AICoachNavigationSupport {
    /// Swaps the top Home coach route in place when possible; otherwise pop then push.
    static func switchCoach(to route: HomeRoute, navigationCoordinator: NavigationCoordinator) {
        if navigationCoordinator.replaceTopHomeCoach(with: route) {
            return
        }
        navigationCoordinator.pop()
        navigationCoordinator.pushHome(route)
    }
}