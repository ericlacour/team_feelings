package com.teamfeelings.application;

/**
 * Port de notification temps réel : prévient les postes d'une équipe après une écriture validée.
 */
public interface TeamNotifier {

  void teamChanged(String teamId, long revision);
}
