package com.pharmacy.rag.security;

public record UserPrincipal(Long userId, String username, String displayName, String role) {
    public boolean isAdmin() {
        return "ADMIN".equalsIgnoreCase(role);
    }
}
