import bcrypt from "bcrypt";
import envConfig from "../../config/env.config.js";

export const generateHash = async ({
    plainText,
    saltRounds = envConfig.SALT_ROUNDS,
} = {}) => {
    return await bcrypt.hash(String(plainText), Number(saltRounds));
};

export const compareHash = async ({ plainText, cipherText } = {}) => {
    if (!plainText || !cipherText) return false;
    return await bcrypt.compare(String(plainText), String(cipherText));
};
