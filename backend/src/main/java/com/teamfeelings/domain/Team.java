package com.teamfeelings.domain;

/** Une équipe : son nom tel que saisi la première fois, son échelle et son sprint en cours. */
public record Team(String teamId, String name, int scale, Long currentSprintId, long revision) {}
