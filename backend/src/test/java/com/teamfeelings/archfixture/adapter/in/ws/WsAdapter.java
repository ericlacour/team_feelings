package com.teamfeelings.archfixture.adapter.in.ws;

import com.teamfeelings.archfixture.adapter.in.rest.RestAdapter;

/** Adaptateur WebSocket qui dépend de l'adaptateur REST : ArchitectureTest doit le refuser. */
public class WsAdapter {
  RestAdapter other;
}
