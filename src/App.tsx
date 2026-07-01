import { BrowserRouter, Route, Routes } from "react-router-dom";
import Home from "./pages/Home.tsx";
import Onboarding from "./pages/Onboarding";
import Profile from "./pages/Profile";
import Auth from "./pages/Auth";
import Account from "./pages/Account";
import Navbar from "./components/layout/Navbar";
import { NeonAuthUIProvider } from '@neondatabase/neon-js/auth/react';
import { authClient } from "./lib/auth.ts";
import AuthProvider from "./context/AuthContext.tsx";

function App() {
    return (
        <NeonAuthUIProvider authClient={authClient}>
        <AuthProvider>
        <BrowserRouter>
            <div className="min-h-screen flex flex-col">
                <Navbar />
                <main className="flex-1">
                    <Routes>
                        <Route index element={<Home />} />
                        <Route path="/onboarding" element={<Onboarding />} />
                        <Route path="/Profile" element={<Profile />} />
                        <Route path="/auth/:pathname" element={<Auth />} />
                        <Route path="/account/:pathname" element={<Account />} />
                    </Routes>
                </main>
            </div>
        </BrowserRouter>
        </AuthProvider>
        </NeonAuthUIProvider>
    );
}

export default App;
