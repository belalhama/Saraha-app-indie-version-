export const successResponse = ({
    res,
    status = 200,
    message = "Success",
    data = undefined,
} = {}) => {
    const payload = {
        success: true,
        message,
    };
    if (data !== undefined) {
        payload.data = data;
    }
    return res.status(status).json(payload);
};
