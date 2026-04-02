import { useEffect, useRef, useState } from "react";
import { router } from "expo-router";
import { getToken } from "./storage";

export default function useProtectedRoute(options = {}) {
    const {
        redirectTo = "/login",
        requireAuth = true,
        guestOnly = false,
    } = options;

    const [isCheckingAuth, setIsCheckingAuth] = useState(true);
    const [isAuthenticated, setIsAuthenticated] = useState(false);

    const hasRedirectedRef = useRef(false);

    useEffect(() => {
        let isMounted = true;

        const checkAuth = async () => {
            try {
                const token = await getToken();
                const authenticated = !!token;

                if (!isMounted) return;

                setIsAuthenticated(authenticated);

                if (requireAuth && !authenticated && !hasRedirectedRef.current) {
                    hasRedirectedRef.current = true;
                    router.replace(redirectTo);
                    return;
                }

                if (guestOnly && authenticated && !hasRedirectedRef.current) {
                    hasRedirectedRef.current = true;
                    router.replace("/dashboard");
                    return;
                }
            } catch (error) {
                if (!isMounted) return;

                setIsAuthenticated(false);

                if (requireAuth && !hasRedirectedRef.current) {
                    hasRedirectedRef.current = true;
                    router.replace(redirectTo);
                    return;
                }
            } finally {
                if (isMounted) {
                    setIsCheckingAuth(false);
                }
            }
        };

        checkAuth();

        return () => {
            isMounted = false;
        };
    }, [redirectTo, requireAuth, guestOnly]);

    return {
        isCheckingAuth,
        isAuthenticated,
    };
}