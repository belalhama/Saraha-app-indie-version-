import CryptoJS from "crypto-js";
import envConfig from "../../config/env.config.js";

export const encrypt = ({
    plainText,
    secretKey = envConfig.ENCRYPTION_SECRET_KEY,
} = {}) => {
    if (plainText === undefined || plainText === null || plainText === "") {
        return null;
    }
    return CryptoJS.AES.encrypt(String(plainText), secretKey).toString();
};

export const decrypt = ({
    cipherText,
    secretKey = envConfig.ENCRYPTION_SECRET_KEY,
} = {}) => {
    if (!cipherText) return null;
    try {
        const bytes = CryptoJS.AES.decrypt(String(cipherText), secretKey);
        const originalText = bytes.toString(CryptoJS.enc.Utf8);
        return originalText || null;
    } catch {
        return null;
    }
};
