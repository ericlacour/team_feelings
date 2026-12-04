package com.teamfeelings;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

/** Point d'entrée du webservice du ressenti de sprint. */
@SpringBootApplication
public class TeamFeelingsApplication {

  public static void main(String[] args) {
    SpringApplication.run(TeamFeelingsApplication.class, args);
  }
}
