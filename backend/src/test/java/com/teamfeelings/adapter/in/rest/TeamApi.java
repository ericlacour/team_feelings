package com.teamfeelings.adapter.in.rest;

import static org.assertj.core.api.Assertions.assertThat;

import com.teamfeelings.ContractSchemas;
import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** Petit client HTTP de test : chaque réponse est validée contre son schéma du contrat. */
final class TeamApi {

  private static final JsonMapper JSON = JsonMapper.builder().build();
  private final HttpClient client = HttpClient.newHttpClient();
  private final String base;

  TeamApi(int port) {
    this.base = "http://localhost:" + port;
  }

  /** Une réponse : statut, type de contenu et corps JSON. */
  record Reply(int status, String contentType, String body) {
    JsonNode json() {
      return JSON.readTree(body);
    }

    String detail() {
      return json().get("detail").asString();
    }

    /** Vérifie le statut et la conformité du corps au schéma attendu ({@code problem} sinon). */
    Reply expect(int expectedStatus, String schema) {
      assertThat(status).as(body).isEqualTo(expectedStatus);
      if (expectedStatus >= 400) {
        assertThat(contentType).startsWith("application/problem+json");
        assertThat(ContractSchemas.validate("problem", body)).as(body).isEmpty();
      } else {
        assertThat(contentType).startsWith("application/json");
        assertThat(ContractSchemas.validate(schema, body)).as(body).isEmpty();
      }
      return this;
    }
  }

  Reply send(String method, String path, String body) {
    HttpRequest.Builder request = HttpRequest.newBuilder(URI.create(base + path));
    if (body == null) {
      request.method(method, HttpRequest.BodyPublishers.noBody());
    } else {
      request
          .header("Content-Type", "application/json")
          .method(method, HttpRequest.BodyPublishers.ofString(body));
    }
    try {
      HttpResponse<String> response =
          client.send(request.build(), HttpResponse.BodyHandlers.ofString());
      return new Reply(
          response.statusCode(),
          response.headers().firstValue("Content-Type").orElse(""),
          response.body());
    } catch (IOException e) {
      throw new java.io.UncheckedIOException(e);
    } catch (InterruptedException e) {
      Thread.currentThread().interrupt();
      throw new IllegalStateException(e);
    }
  }

  Reply get(String path) {
    return send("GET", path, null);
  }

  Reply put(String path, String body) {
    return send("PUT", path, body);
  }

  Reply post(String path, String body) {
    return send("POST", path, body);
  }

  /** Une chaîne JSON échappée. */
  static String str(String value) {
    return JSON.writeValueAsString(value);
  }
}
