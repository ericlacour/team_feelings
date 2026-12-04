package com.teamfeelings.adapter.in.rest;

import com.teamfeelings.domain.DomainException;
import java.net.URI;
import java.util.Locale;
import org.jspecify.annotations.Nullable;
import org.springframework.context.MessageSource;
import org.springframework.core.MethodParameter;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.MediaType;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageConverter;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.http.server.ServerHttpRequest;
import org.springframework.http.server.ServerHttpResponse;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.context.request.WebRequest;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.servlet.mvc.method.annotation.ResponseBodyAdvice;
import org.springframework.web.servlet.mvc.method.annotation.ResponseEntityExceptionHandler;

/**
 * Erreurs REST en {@code application/problem+json} (RFC 9457), conformes à {@code problem.json}
 * (design D5) : {@code 400} pour une saisie invalide, {@code 404} pour une équipe ou un sprint
 * inconnu, {@code 409} pour un conflit avec l'état de l'équipe. Le {@code detail} vient de {@code
 * messages.properties}, le catalogue des messages, aux textes du prototype.
 */
@RestControllerAdvice
public class RestErrorHandler extends ResponseEntityExceptionHandler
    implements ResponseBodyAdvice<Object> {

  static final URI ABOUT_BLANK = URI.create("about:blank");

  private final MessageSource messages;

  public RestErrorHandler(MessageSource messages) {
    this.messages = messages;
  }

  @ExceptionHandler(DomainException.class)
  ResponseEntity<ProblemDetail> domain(DomainException e) {
    HttpStatus status =
        switch (e.problem().kind()) {
          case INVALID -> HttpStatus.BAD_REQUEST;
          case NOT_FOUND -> HttpStatus.NOT_FOUND;
          case CONFLICT -> HttpStatus.CONFLICT;
        };
    Object[] args = e.args().isEmpty() ? null : e.args().toArray();
    String detail =
        messages.getMessage("problem." + e.problem().name(), args, e.getMessage(), Locale.FRENCH);
    return ResponseEntity.status(status)
        .contentType(MediaType.APPLICATION_PROBLEM_JSON)
        .body(problem(status, detail));
  }

  /** Identifiant de sprint non numérique : corps de requête ou adresse illisible. */
  @ExceptionHandler(MethodArgumentTypeMismatchException.class)
  ResponseEntity<ProblemDetail> typeMismatch() {
    return ResponseEntity.badRequest()
        .contentType(MediaType.APPLICATION_PROBLEM_JSON)
        .body(malformed());
  }

  /**
   * Corps illisible : JSON invalide, type erroné (texte au lieu d'un entier), champ hors contrat.
   */
  @Override
  protected ResponseEntity<Object> handleHttpMessageNotReadable(
      HttpMessageNotReadableException ex,
      HttpHeaders headers,
      HttpStatusCode status,
      WebRequest request) {
    return handleExceptionInternal(ex, malformed(), headers, status, request);
  }

  /** {@code pseudo} absent de {@code GET …/state}. */
  @Override
  protected ResponseEntity<Object> handleMissingServletRequestParameter(
      MissingServletRequestParameterException ex,
      HttpHeaders headers,
      HttpStatusCode status,
      WebRequest request) {
    return handleExceptionInternal(ex, malformed(), headers, status, request);
  }

  /** Spring 7 omet {@code type} quand il vaut {@code about:blank} ; le contrat l'attend. */
  @Override
  protected ResponseEntity<Object> createResponseEntity(
      @Nullable Object body, HttpHeaders headers, HttpStatusCode statusCode, WebRequest request) {
    if (body instanceof ProblemDetail problem && problem.getType() == null) {
      problem.setType(ABOUT_BLANK);
    }
    return super.createResponseEntity(body, headers, statusCode, request);
  }

  @Override
  public boolean supports(
      MethodParameter returnType, Class<? extends HttpMessageConverter<?>> converterType) {
    return true;
  }

  /** {@code instance} : le chemin de la requête, quand il manque. */
  @Override
  public @Nullable Object beforeBodyWrite(
      @Nullable Object body,
      MethodParameter returnType,
      MediaType selectedContentType,
      Class<? extends HttpMessageConverter<?>> selectedConverterType,
      ServerHttpRequest request,
      ServerHttpResponse response) {
    if (body instanceof ProblemDetail problem && problem.getInstance() == null) {
      problem.setInstance(URI.create(request.getURI().getRawPath()));
    }
    return body;
  }

  private ProblemDetail malformed() {
    return problem(
        HttpStatus.BAD_REQUEST, messages.getMessage("error.malformed-body", null, Locale.FRENCH));
  }

  private static ProblemDetail problem(HttpStatus status, String detail) {
    ProblemDetail problem = ProblemDetail.forStatusAndDetail(status, detail);
    problem.setType(ABOUT_BLANK);
    problem.setTitle(status.getReasonPhrase());
    return problem;
  }
}
