package com.langrush.controller;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.server.ResponseStatusException;

import com.langrush.service.RoomException;

import java.net.URI;
import java.util.NoSuchElementException;

/**
 * Centralized error handling. Maps known failures to safe {@link ProblemDetail}
 * (RFC 7807) responses; never leaks internals/stack traces to clients.
 */
@RestControllerAdvice
public class GlobalExceptionHandler {

    private static final Logger log = LoggerFactory.getLogger(GlobalExceptionHandler.class);

    @ExceptionHandler(IllegalArgumentException.class)
    public ProblemDetail handleIllegalArgument(IllegalArgumentException ex) {
        ProblemDetail pd = ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, safe(ex.getMessage(), "Bad request"));
        pd.setTitle("Bad Request");
        pd.setType(URI.create("https://langrush/errors/bad-request"));
        return pd;
    }

    @ExceptionHandler(RoomException.class)
    public ResponseEntity<ProblemDetail> handleRoom(RoomException ex) {
        ProblemDetail pd = ProblemDetail.forStatusAndDetail(ex.code.http, safe(ex.getMessage(), ex.code.name()));
        pd.setTitle(ex.code.name());
        pd.setProperty("code", ex.code.name());
        return ResponseEntity.status(ex.code.http).body(pd);
    }

    @ExceptionHandler(NoSuchElementException.class)
    public ProblemDetail handleNotFound(NoSuchElementException ex) {
        ProblemDetail pd = ProblemDetail.forStatusAndDetail(HttpStatus.NOT_FOUND, safe(ex.getMessage(), "Not found"));
        pd.setTitle("Not Found");
        pd.setType(URI.create("https://langrush/errors/not-found"));
        return pd;
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ProblemDetail handleValidation(MethodArgumentNotValidException ex) {
        ProblemDetail pd = ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, "Validation failed");
        pd.setTitle("Validation Failed");
        pd.setType(URI.create("https://langrush/errors/validation"));
        pd.setProperty("errors", ex.getBindingResult().getFieldErrors().stream()
                .map(f -> f.getField() + ": " + f.getDefaultMessage())
                .toList());
        return pd;
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ProblemDetail handleUnreadable(HttpMessageNotReadableException ex) {
        ProblemDetail pd = ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, "Malformed request body");
        pd.setTitle("Bad Request");
        return pd;
    }

    @ExceptionHandler(ResponseStatusException.class)
    public ResponseEntity<ProblemDetail> handleResponseStatus(ResponseStatusException ex) {
        return ResponseEntity.status(ex.getStatusCode()).body(ProblemDetail.forStatusAndDetail(ex.getStatusCode(), safe(ex.getReason(), "Request failed")));
    }

    @ExceptionHandler(Exception.class)
    public ProblemDetail handleGeneric(Exception ex) {
        log.error("Unhandled exception", ex);
        ProblemDetail pd = ProblemDetail.forStatusAndDetail(HttpStatus.INTERNAL_SERVER_ERROR, "Unexpected error");
        pd.setTitle("Internal Server Error");
        pd.setType(URI.create("https://langrush/errors/internal"));
        return pd;
    }

    private static String safe(String message, String fallback) {
        return (message == null || message.isBlank()) ? fallback : message;
    }
}
