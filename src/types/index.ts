// types.ts
export interface User {
    id: string;
    createdAt: Date;        // Change from string to Date
    updatedAt: Date;        // Change from string to Date
    email: string;
    emailVerified: boolean;
    name: string;
    image?: string | null;
    banned?: boolean | null;
    role?: string | null;
    banReason?: string | null;
    banExpires?: Date | null;
    phoneNumber?: string | null;
    phoneNumberVerified?: boolean | null;
}