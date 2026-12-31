package com.aims.modules.ai.provider;

public class AiProviderException extends RuntimeException {

    private final String errorCode;
    private final int httpStatus;

    public AiProviderException(String errorCode, int httpStatus, String message) {
        super(message);
        this.errorCode = errorCode;
        this.httpStatus = httpStatus;
    }

    public String getErrorCode() {
        return errorCode;
    }

    public int getHttpStatus() {
        return httpStatus;
    }
}
