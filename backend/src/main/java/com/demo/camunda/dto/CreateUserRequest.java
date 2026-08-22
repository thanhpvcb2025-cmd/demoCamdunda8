package com.demo.camunda.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public class CreateUserRequest {

    @NotBlank(message = "username is required")
    private String username;

    @NotBlank(message = "password is required")
    @Size(min = 6, message = "password must be at least 6 characters")
    private String password;

    @NotBlank(message = "fullName is required")
    private String fullName;

    @Email(message = "email must be valid")
    private String email;

    @NotBlank(message = "role is required")
    private String role; // EMPLOYEE | MANAGER | HR

    public String getUsername()  { return username; }
    public void setUsername(String username) { this.username = username; }

    public String getPassword()  { return password; }
    public void setPassword(String password) { this.password = password; }

    public String getFullName()  { return fullName; }
    public void setFullName(String fullName) { this.fullName = fullName; }

    public String getEmail()     { return email; }
    public void setEmail(String email) { this.email = email; }

    public String getRole()      { return role; }
    public void setRole(String role) { this.role = role; }
}
