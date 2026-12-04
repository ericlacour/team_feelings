package com.teamfeelings.application;

import java.util.function.Supplier;

/** Port transactionnel : l'action s'exécute dans une transaction, validée à son retour. */
public interface Transactions {

  <T> T inTransaction(Supplier<T> action);
}
