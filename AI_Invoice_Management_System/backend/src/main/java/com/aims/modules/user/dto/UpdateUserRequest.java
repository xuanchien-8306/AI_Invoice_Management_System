package com.aims.modules.user.dto;

import com.aims.modules.user.entity.UserRole;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record UpdateUserRequest(
        @NotBlank(message = "Họ tên không được để trống")
        @Size(max = 150, message = "Họ tên tối đa 150 ký tự")
        String fullName,

        @Size(max = 30, message = "Số điện thoại tối đa 30 ký tự")
        String phone,

        @Size(max = 150, message = "Phòng ban tối đa 150 ký tự")
        String department,

        @NotNull(message = "Vai trò không được để trống")
        UserRole role
) {
}
