package com.swiftdrop.admin.controller;

import com.swiftdrop.admin.dto.*;
import com.swiftdrop.admin.service.PricingService;

import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;
import java.math.BigDecimal;

@RestController
@RequestMapping("/api/v1/admin/pricing")
public class PricingController {

    private final PricingService service;

    public PricingController(PricingService service) {
        this.service = service;
    }

    @PostMapping
    public ResponseEntity<PricingResponse> create(
            @Valid @RequestBody CreatePricingRequest request
    ) {

        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(service.create(request));
    }

    @GetMapping
    public ResponseEntity<List<PricingResponse>> getAll() {

        return ResponseEntity.ok(service.getAll());
    }

    @GetMapping("/quote")
    public ResponseEntity<PricingResponse> getQuote(
            @RequestParam UUID zoneId,
            @RequestParam BigDecimal weightKg
    ) {

        return ResponseEntity.ok(service.getQuote(zoneId, weightKg));
    }

    @GetMapping("/{id}")
    public ResponseEntity<PricingResponse> getById(
            @PathVariable UUID id
    ) {

        return ResponseEntity.ok(service.getById(id));
    }

    @GetMapping("/quote")
    public ResponseEntity<PricingResponse> quote(
            @RequestParam UUID zoneId,
            @RequestParam BigDecimal weightKg
    ) {
        return ResponseEntity.ok(service.quote(zoneId, weightKg));
    }

    @PutMapping("/{id}")
    public ResponseEntity<PricingResponse> update(
            @PathVariable UUID id,
            @Valid @RequestBody UpdatePricingRequest request
    ) {

        return ResponseEntity.ok(
                service.update(id, request)
        );
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(
            @PathVariable UUID id
    ) {

        service.delete(id);

        return ResponseEntity.noContent().build();
    }
}
