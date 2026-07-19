import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { User, UserProfile } from "../types";
import { authClient } from "../lib/auth";
import { api } from "../lib/api";

interface AuthContextType {
    user: User | null;
    isLoading: boolean;
    saveProfile: (
        profile: Omit<UserProfile, "userId" | "updatedAt">,
    ) => Promise<void>;

    generatePlan: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export default function AuthProvider({ children }: { children: ReactNode }) {
    const [neonUser, setNeonUser] = useState<User | null>(null);
    const [isLoading, setLoading] = useState(true);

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

    // async function saveProfile(profileData: Omit<UserProfile, "userId" | "updatedAt">,) {
    //     if(!neonUser){
    //         throw new Error("User must be authenticated to save profile");
    //     }

    //     await api.saveProfile(neonUser.id, profileData);
    // }
    async function saveProfile(profileData: Omit<UserProfile, "userId" | "updatedAt">,) {
        console.log("saveProfile called, neonUser:", neonUser);  // DEBUG

        if (!neonUser) {
            console.error("User is null!");  // DEBUG
            throw new Error("User must be authenticated to save profile");
        }

        try {
            const result = await api.saveProfile(neonUser.id, profileData);
            console.log("Profile saved successfully:", result);  // DEBUG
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
    }

    return (
        <AuthContext.Provider value={{ user: neonUser, isLoading, saveProfile, generatePlan }}>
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