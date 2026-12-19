package com.soldaMaster.solda.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Getter
@Setter
@NoArgsConstructor
public class QrScanRequest {
    @NotBlank(message = "El contenido del código QR es obligatorio")
    private String qrData;
}
