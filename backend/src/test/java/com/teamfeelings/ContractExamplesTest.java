package com.teamfeelings;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.MethodSource;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;

/**
 * Le webservice et le contrat ({@code contract/}) disent la même chose : la réponse réelle de
 * {@code /api/health} et chaque exemple sont valides contre leur JSON Schema.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class ContractExamplesTest extends PostgresTestBase {

  private static final Path EXAMPLES = Path.of("..", "contract", "examples");

  @LocalServerPort int port;

  @Test
  void theHealthResponseMatchesItsSchema() throws Exception {
    HttpResponse<String> response =
        HttpClient.newHttpClient()
            .send(
                HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/api/health"))
                    .build(),
                HttpResponse.BodyHandlers.ofString());

    assertThat(response.statusCode()).isEqualTo(200);
    assertThat(ContractSchemas.validate("health-response", response.body())).isEmpty();
  }

  @Test
  void aResponseOutsideTheContractIsRejected() {
    assertThat(ContractSchemas.validate("health-response", "{\"status\":\"DOWN\"}")).isNotEmpty();
    assertThat(ContractSchemas.validate("health-response", "{\"status\":\"UP\",\"extra\":1}"))
        .isNotEmpty();
  }

  static List<Path> examples() throws IOException {
    try (Stream<Path> files = Files.walk(EXAMPLES)) {
      return files.filter(file -> file.toString().endsWith(".json")).sorted().toList();
    }
  }

  /** Chaque schéma du contrat, nouveaux compris, a au moins un exemple validé ci-dessous. */
  @Test
  void everySchemaHasAtLeastOneExample() throws IOException {
    List<String> covered =
        examples().stream().map(file -> file.getParent().getFileName().toString()).toList();
    try (Stream<Path> schemas = Files.list(Path.of("..", "contract", "schemas"))) {
      assertThat(
              schemas
                  .map(file -> file.getFileName().toString().replace(".json", ""))
                  .filter(schema -> !covered.contains(schema)))
          .isEmpty();
    }
  }

  @ParameterizedTest
  @MethodSource("examples")
  void everyExampleMatchesTheSchemaOfItsFolder(Path example) throws IOException {
    String schema = example.getParent().getFileName().toString();
    assertThat(ContractSchemas.validate(schema, Files.readString(example))).isEmpty();
  }
}
