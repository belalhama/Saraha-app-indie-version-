import { OAuth2Client } from "google-auth-library";
import envConfig from "../../config/env.config.js";
import { AppError } from "../utils/error/error.handler.js";

const getOAuthClient = ({ requireSecret = false } = {}) => {
    if (!envConfig.GOOGLE_CLIENT_ID) {
        throw new AppError(
            "GOOGLE_CLIENT_ID is missing in .env. Configure your Google OAuth Client ID to use Google Sign-In",
            503
        );
    }

    if (requireSecret && !envConfig.GOOGLE_CLIENT_SECRET) {
        throw new AppError(
            "GOOGLE_CLIENT_SECRET is missing in .env. Configure it for the OAuth redirect flow, or use POST /auth/google-signin with a frontend idToken",
            503
        );
    }

    return new OAuth2Client(
        envConfig.GOOGLE_CLIENT_ID,
        envConfig.GOOGLE_CLIENT_SECRET || undefined,
        envConfig.GOOGLE_REDIRECT_URI
    );
};

/**
 * Verifies a Google Sign-In ID token sent from a web/mobile client (Google Identity Services)
 */
export const verifyGoogleIdToken = async (idToken) => {
    const client = getOAuthClient();

    let ticket;
    try {
        ticket = await client.verifyIdToken({
            idToken,
            audience: envConfig.GOOGLE_CLIENT_ID,
        });
    } catch (error) {
        throw new AppError(`Invalid or expired Google ID token: ${error.message}`, 401);
    }

    const payload = ticket.getPayload();
    if (!payload?.email || !payload.email_verified) {
        throw new AppError("Google account email is not verified", 400);
    }

    return payload;
};

/**
 * Generates a Google OAuth 2.0 consent URL for direct browser redirect Sign-In
 */
export const generateGoogleSignInUrl = () => {
    const client = getOAuthClient({ requireSecret: true });

    return client.generateAuthUrl({
        access_type: "offline",
        prompt: "select_account",
        scope: ["openid", "email", "profile"],
    });
};

/**
 * Exchanges an OAuth 2.0 authorization code from /auth/google/callback and verifies the resulting ID token
 */
export const verifyGoogleAuthorizationCode = async (code) => {
    const client = getOAuthClient({ requireSecret: true });

    let tokens;
    try {
        const tokenResponse = await client.getToken(code);
        tokens = tokenResponse.tokens;
    } catch (error) {
        throw new AppError(
            `Failed to exchange Google authorization code: ${error.message}`,
            401
        );
    }

    if (!tokens?.id_token) {
        throw new AppError("Google did not return an id_token", 401);
    }

    return await verifyGoogleIdToken(tokens.id_token);
};
