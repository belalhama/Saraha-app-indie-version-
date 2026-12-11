import { tokenTypeEnum } from "../../enums/index.enum.js";
import { asyncHandler } from "../utils/error/error.handler.js";
import { decodeAndVerifyToken } from "../utils/token/token.js";

export const authentication = ({ tokenType = tokenTypeEnum.access } = {}) => {
    return asyncHandler(async (req, res, next) => {
        const authorization = req.headers.authorization;
        const { user, decoded } = await decodeAndVerifyToken({
            authorization,
            tokenType,
        });

        req.user = user;
        req.decoded = decoded;
        return next();
    });
};
