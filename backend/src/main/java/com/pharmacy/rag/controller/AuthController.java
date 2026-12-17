package com.pharmacy.rag.controller;

import com.pharmacy.rag.common.ApiResponse;
import com.pharmacy.rag.common.BusinessException;
import com.pharmacy.rag.dto.AuthDtos;
import com.pharmacy.rag.entity.SysUser;
import com.pharmacy.rag.repository.SysUserRepository;
import com.pharmacy.rag.security.JwtUtil;
import com.pharmacy.rag.security.UserPrincipal;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final SysUserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtUtil jwtUtil;

    public AuthController(
            SysUserRepository userRepository,
            PasswordEncoder passwordEncoder,
            JwtUtil jwtUtil
    ) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtUtil = jwtUtil;
    }

    @PostMapping("/login")
    public ApiResponse<AuthDtos.AuthResponse> login(@Valid @RequestBody AuthDtos.LoginRequest req) {
        SysUser user = userRepository.findByUsername(req.username().trim())
                .orElseThrow(() -> new BusinessException(HttpStatus.UNAUTHORIZED, "用户名或密码错误"));
        if (!passwordEncoder.matches(req.password(), user.getPasswordHash())) {
            throw new BusinessException(HttpStatus.UNAUTHORIZED, "用户名或密码错误");
        }
        UserPrincipal principal = new UserPrincipal(
                user.getId(), user.getUsername(), user.getDisplayName(), user.getRole()
        );
        String token = jwtUtil.generateToken(principal);
        return ApiResponse.ok(new AuthDtos.AuthResponse(
                token,
                new AuthDtos.UserProfileDto(
                        user.getId(), user.getUsername(), user.getDisplayName(), user.getRole(), user.getPhone()
                )
        ));
    }

    @PostMapping("/register")
    public ApiResponse<AuthDtos.AuthResponse> register(@Valid @RequestBody AuthDtos.RegisterRequest req) {
        String username = req.username().trim();
        if (userRepository.existsByUsername(username)) {
            throw new BusinessException("用户名已被占用：" + username);
        }
        SysUser user = new SysUser();
        user.setUsername(username);
        user.setPasswordHash(passwordEncoder.encode(req.password()));
        user.setDisplayName(req.displayName().trim());
        user.setPhone(req.phone());
        user.setRole("USER");
        SysUser saved = userRepository.save(user);

        UserPrincipal principal = new UserPrincipal(
                saved.getId(), saved.getUsername(), saved.getDisplayName(), saved.getRole()
        );
        String token = jwtUtil.generateToken(principal);
        return ApiResponse.ok(new AuthDtos.AuthResponse(
                token,
                new AuthDtos.UserProfileDto(
                        saved.getId(), saved.getUsername(), saved.getDisplayName(), saved.getRole(), saved.getPhone()
                )
        ));
    }

    @GetMapping("/me")
    public ApiResponse<AuthDtos.UserProfileDto> me(@AuthenticationPrincipal UserPrincipal principal) {
        SysUser user = userRepository.findById(principal.userId())
                .orElseThrow(() -> new BusinessException(HttpStatus.NOT_FOUND, "用户不存在"));
        return ApiResponse.ok(new AuthDtos.UserProfileDto(
                user.getId(), user.getUsername(), user.getDisplayName(), user.getRole(), user.getPhone()
        ));
    }
}
