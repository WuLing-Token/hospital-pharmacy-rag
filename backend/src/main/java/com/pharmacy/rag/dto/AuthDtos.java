package com.pharmacy.rag.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public class AuthDtos {

    public record LoginRequest(
            @NotBlank(message = "用户名不能为空") String username,
            @NotBlank(message = "密码不能为空") String password
    ) {}

    public record RegisterRequest(
            @NotBlank(message = "用户名不能为空") @Size(min = 3, max = 40, message = "用户名长度需在3-40字符之间") String username,
            @NotBlank(message = "密码不能为空") @Size(min = 6, max = 60, message = "密码至少6位") String password,
            @NotBlank(message = "姓名不能为空") @Size(max = 60) String displayName,
            String phone
    ) {}

    public record UserProfileDto(
            Long id,
            String username,
            String displayName,
            String role,
            String phone
    ) {}

    public record AuthResponse(
            String token,
            UserProfileDto user
    ) {}
}
