package com.swiftdrop.courier.config;

import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.security.SecurityRequirement;
import io.swagger.v3.oas.models.security.SecurityScheme;
import io.swagger.v3.oas.models.servers.Server;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.util.List;

@Configuration
public class OpenApiConfig {

    @Bean
    public OpenAPI courierOpenAPI(
            @Value("${app.swagger.server-url:http://localhost:4003}") String serverUrl,
            @Value("${info.app.version:0.1.0}") String version) {
        return new OpenAPI()
                .info(new Info()
                        .title("SwiftDrop Courier & Delivery Service API")
                        .description("Manages courier task boards, driver duty availability, delivery progress updates, and proof-of-delivery photo uploads.")
                        .version(version))
                .servers(List.of(
                        new Server().url(serverUrl).description("Courier Service (Direct / Local)")
                ))
                .components(new Components()
                        .addSecuritySchemes("bearerAuth", new SecurityScheme()
                                .name("bearerAuth")
                                .type(SecurityScheme.Type.HTTP)
                                .scheme("bearer")
                                .bearerFormat("JWT")
                                .description("Enter the JWT Bearer access token issued by Auth Service")))
                .addSecurityItem(new SecurityRequirement().addList("bearerAuth"));
    }
}
