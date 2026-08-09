import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import type { TrainingPlan, User, UserProfile } from "../types";
import { authClient } from "../lib/auth";
import { api } from "../lib/api";

interface AuthContextType {
    user: User | null;
    plan: TrainingPlan | null;
    isLoading: boolean;
    isPlanLoading: boolean;
    saveProfile: (
        profile: Omit<UserProfile, "userId" | "updatedAt">,
    ) => Promise<void>;

    generatePlan: () => Promise<void>;
    refreshData: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export default function AuthProvider({ children }: { children: ReactNode }) {
    const [neonUser, setNeonUser] = useState<User | null>(null);
    const [plan, setPlan] = useState<TrainingPlan | null>(null);
    const [isLoading, setLoading] = useState(true);
    const [isPlanLoading, setIsPlanLoading] = useState(true);
    const isRefreshingRef = useRef(false);

    useEffect(() => {
        async function loadUser() {
            try {
                const result = await authClient.getSession();
                if (result && result.data?.user) {
                    setNeonUser(result.data.user);
                }
                else {
                    setNeonUser(null);
                }
            } catch (err) {
                setNeonUser(null);
            }
            finally {
                setLoading(false);
            }
        }

        loadUser();
    }, []);

    useEffect(() => {
        if(!isLoading){
            if(neonUser?.id) {
                refreshData();
            }
            else{
                setPlan(null);
            }
            setLoading(false);
        }
    }, [neonUser?.id, isLoading]);

    //RefreshData memoize
    const refreshData = useCallback(async () => {
        if (!neonUser || isRefreshingRef.current) {
            return;
        }

        isRefreshingRef.current = true;
        setIsPlanLoading(true);
        try {
            const planData = await api.getCurrentPlan(neonUser.id).catch(() => null);
            if (planData) {
                setPlan({
                    id: planData.id,
                    userId: planData.userId,
                    overview: planData.planJson.overview,
                    weeklySchedule: planData.planJson.weeklySchedule,
                    progression: planData.planJson.progression,
                    version: planData.version,
                    createdAt: planData.createdAt,
                });
            }
        } catch (error) {
            console.error("Error refreshing data: ", error);
        } finally {
            isRefreshingRef.current = false;
            setIsPlanLoading(false);
        }
    }, [neonUser?.id]);

    async function saveProfile(profileData: Omit<UserProfile, "userId" | "updatedAt">,) {
        console.log("saveProfile called, neonUser:", neonUser);  // DEBUG

        if (!neonUser) {
            console.error("User is null!");  // DEBUG
            throw new Error("User must be authenticated to save profile");
        }

        try {
            const result = await api.saveProfile(neonUser.id, profileData);
            console.log("Profile saved successfully:", result);  // DEBUG

            await refreshData();
        } catch (error) {
            console.error("Error saving profile:", error);  // DEBUG
            throw error;
        }
    }

    async function generatePlan() {
        if (!neonUser) {
            throw new Error("User must be authenticated to save profile");
        }

        await api.generatePlan(neonUser.id);

        await refreshData();
    }

    return (
        <AuthContext.Provider
            value={{
                user: neonUser,
                isLoading,
                isPlanLoading,
                saveProfile,
                generatePlan,
                refreshData,
                plan,
            }}>
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    const context = useContext(AuthContext);
    if (!context) {
        throw new Error("useAuth must be used within an AuthProvider");
    }

    return context;
}