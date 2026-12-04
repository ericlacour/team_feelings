package com.teamfeelings.domain;

import java.time.Instant;

/** Le ressenti d'un pseudo pour un sprint, avec l'échelle en vigueur au moment de la saisie. */
public record Feeling(String pseudo, int note, int scale, Instant updatedAt) {}
