package com.langrush.service;

import org.springframework.http.HttpStatus;

public class RoomException extends RuntimeException {
    public enum Code {
        UNAUTHENTICATED(HttpStatus.UNAUTHORIZED),
        INVALID_ROOM_CODE(HttpStatus.BAD_REQUEST),
        INVALID_NAME(HttpStatus.BAD_REQUEST),
        ROOM_NOT_FOUND(HttpStatus.NOT_FOUND),
        ROOM_FULL(HttpStatus.CONFLICT),
        ROOM_CLOSED(HttpStatus.CONFLICT),
        ALREADY_STARTED(HttpStatus.CONFLICT),
        ALREADY_IN_ROOM(HttpStatus.CONFLICT),
        NOT_HOST(HttpStatus.FORBIDDEN),
        NOT_ENOUGH_PLAYERS(HttpStatus.CONFLICT),
        PLAYERS_NOT_READY(HttpStatus.CONFLICT),
        INVALID_PLAYER(HttpStatus.BAD_REQUEST),
        UNKNOWN(HttpStatus.INTERNAL_SERVER_ERROR);

        public final HttpStatus http;
        Code(HttpStatus http) { this.http = http; }
    }

    public final Code code;
    public RoomException(Code code, String message) { super(message); this.code = code; }
}
