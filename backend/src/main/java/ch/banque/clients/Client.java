package ch.banque.clients;

import java.time.LocalDate;
import java.util.UUID;

public record Client(UUID id, String nom, String prenom, String email, LocalDate dateNaissance) {}
