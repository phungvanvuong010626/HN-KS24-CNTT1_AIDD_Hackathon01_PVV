package com.lenshub.service;

import com.lenshub.exception.ApiException;
import com.lenshub.model.Rental;
import com.lenshub.model.RentalStatus;
import com.lenshub.repository.RentalRepository;
import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

@Service
public class ReportService {
  private final RentalRepository rentalRepository;
  private final RentalService rentalService;

  public ReportService(RentalRepository rentalRepository, RentalService rentalService) {
    this.rentalRepository = rentalRepository;
    this.rentalService = rentalService;
  }

  /** RETURNED rentals whose returnedDate is within [from, to], both ends included. */
  public Map<String, Object> buildReturnReport(String rawFrom, String rawTo) {
    LocalDate from = rentalService.parseStrictDate(rawFrom, "from");
    LocalDate to = rentalService.parseStrictDate(rawTo, "to");
    if (from.isAfter(to)) {
      throw new ApiException(HttpStatus.BAD_REQUEST, "from must not be after to");
    }

    List<Rental> rentals =
        rentalRepository.findByStatusAndReturnedDateBetweenOrderByIdAsc(RentalStatus.RETURNED, from, to);
    int returnedCount = rentals.size();
    int lateCount = (int) rentals.stream().filter(r -> r.getReturnedDate().isAfter(r.getEndDate())).count();
    long lateRate = returnedCount == 0 ? 0 : Math.round(lateCount * 100.0 / returnedCount);
    long revenue = rentals.stream()
        .mapToLong(r -> (long) r.getRentalFee() + r.getExtensionFee() + r.getLateFee() + r.getDamageFee())
        .sum();

    Map<String, Object> report = new LinkedHashMap<>();
    report.put("from", from.toString());
    report.put("to", to.toString());
    report.put("returnedCount", returnedCount);
    report.put("lateCount", lateCount);
    report.put("lateRate", lateRate);
    report.put("revenue", revenue);
    report.put("rentals", rentals);
    return report;
  }
}
