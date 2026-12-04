package com.teamfeelings.adapter.in.ws;

/**
 * Messages serveur → client du canal, conformes à {@code team-changed.json} et {@code tick.json}.
 */
final class TeamSocketMessages {

  private TeamSocketMessages() {}

  /** L'équipe a changé : le client relit sa vue. */
  record TeamChanged(String type, long revision) {
    TeamChanged(long revision) {
      this("teamChanged", revision);
    }
  }

  /** Signe de vie, toutes les 5 secondes. */
  record Tick(String type) {
    static final Tick INSTANCE = new Tick("tick");
  }
}
