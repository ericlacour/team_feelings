package com.teamfeelings.adapter.out.persistence;

import com.teamfeelings.application.Transactions;
import java.util.function.Supplier;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;

/** Le port transactionnel sur les transactions JDBC de Spring. */
@Component
class SpringTransactions implements Transactions {

  private final TransactionTemplate template;

  SpringTransactions(TransactionTemplate template) {
    this.template = template;
  }

  @Override
  public <T> T inTransaction(Supplier<T> action) {
    return template.execute(status -> action.get());
  }
}
