package com.studybuddy;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.autoconfigure.security.servlet.UserDetailsServiceAutoConfiguration;

// UserDetailsServiceAutoConfiguration is excluded because JwtAuthFilter sets
// the SecurityContext directly - there's no UserDetailsService/AuthenticationManager
// in this app, so Spring Boot's default in-memory user is unused noise.
@SpringBootApplication(exclude = UserDetailsServiceAutoConfiguration.class)
public class StudyBuddyApplication {

    public static void main(String[] args) {
        SpringApplication.run(StudyBuddyApplication.class, args);
    }
}
