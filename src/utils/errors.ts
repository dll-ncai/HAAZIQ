export class AppError extends Error {
    statusCode: number;
    code: string;

    constructor(message: string, statusCode: number, code: string) {
        super(message);
        this.statusCode = statusCode;
        this.code = code;
        this.name = 'AppError';
    }

    static badRequest(message: string) { return new AppError(message, 400, 'VALIDATION_ERROR'); }
    static unauthorized(message = 'Unauthorized') { return new AppError(message, 401, 'UNAUTHORIZED'); }
    static forbidden(message = 'Forbidden') { return new AppError(message, 403, 'FORBIDDEN'); }
    static notFound(entity = 'Resource') { return new AppError(`${entity} not found`, 404, 'NOT_FOUND'); }
    static conflict(message: string) { return new AppError(message, 409, 'CONFLICT'); }
    static unprocessable(message: string) { return new AppError(message, 422, 'UNPROCESSABLE'); }
}
