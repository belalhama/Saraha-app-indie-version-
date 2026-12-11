export const genderEnum = Object.freeze({
    male: "male",
    female: "female",
});

export const roleEnum = Object.freeze({
    user: "user",
    admin: "admin",
});

export const providerEnum = Object.freeze({
    system: "system",
    google: "google",
});

export const tokenTypeEnum = Object.freeze({
    access: "access",
    refresh: "refresh",
});

export const signaturePrefixEnum = Object.freeze({
    user: "Bearer",
    admin: "System",
});

export const otpTypeEnum = Object.freeze({
    confirmEmail: "confirmEmail",
    forgetPassword: "forgetPassword",
});

export const logoutFlagEnum = Object.freeze({
    current: "current",
    all: "all",
});
