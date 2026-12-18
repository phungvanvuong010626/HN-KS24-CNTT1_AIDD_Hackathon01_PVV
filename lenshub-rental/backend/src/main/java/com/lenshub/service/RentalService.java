package com.lenshub.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.lenshub.dto.CreateRentalRequest;
import com.lenshub.exception.ApiException;
import com.lenshub.model.Device;
import com.lenshub.model.DeviceCategory;
import com.lenshub.model.Rental;
import com.lenshub.model.RentalExtension;
import com.lenshub.model.RentalStatus;
import com.lenshub.repository.DeviceRepository;
import com.lenshub.repository.RentalExtensionRepository;
import com.lenshub.repository.RentalRepository;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class RentalService {
  public static final int MAX_RENTAL_DAYS = 14;
  public static final int MAX_EXTENSION_COUNT = 2;
  public static final int MAX_ADDED_DAYS = 7;
  public static final int FULL_PRICE_ADDED_DAYS = 3;
  public static final double DISCOUNTED_EXTENSION_RATE = 0.8;
  public static final int HALF_PRICE_LATE_DAYS = 2;
  public static final double HALF_PRICE_LATE_RATE = 0.5;
  private static final List<RentalStatus> ACTIVE_STATUSES = List.of(RentalStatus.RESERVED, RentalStatus.PICKED_UP);

  private final RentalRepository rentalRepository;
  private final DeviceRepository deviceRepository;
  private final RentalExtensionRepository rentalExtensionRepository;
  private final String configuredToday;

  public RentalService(
      RentalRepository rentalRepository,
      DeviceRepository deviceRepository,
      RentalExtensionRepository rentalExtensionRepository,
      @Value("${lenshub.today:2026-12-21}") String configuredToday) {
    this.rentalRepository = rentalRepository;
    this.deviceRepository = deviceRepository;
    this.rentalExtensionRepository = rentalExtensionRepository;
    this.configuredToday = configuredToday;
  }

  public LocalDate getToday() {
    return LocalDate.parse(configuredToday);
  }

  public LocalDate parseStrictDate(String rawDate, String fieldName) {
    if (rawDate == null || !rawDate.matches("^\\d{4}-\\d{2}-\\d{2}$")) {
      throw new ApiException(HttpStatus.BAD_REQUEST, fieldName + " must be a valid YYYY-MM-DD date");
    }
    try {
      return LocalDate.parse(rawDate);
    } catch (DateTimeParseException ex) {
      throw new ApiException(HttpStatus.BAD_REQUEST, fieldName + " is not a valid calendar date");
    }
  }

  /** Both periods include their first and last day. */
  public static boolean periodsOverlap(LocalDate startA, LocalDate endA, LocalDate startB, LocalDate endB) {
    return !startA.isAfter(endB) && !startB.isAfter(endA);
  }

  public List<Device> listDevices() {
    return deviceRepository.findAllByOrderByIdAsc();
  }

  public List<Rental> listRentals(String statusFilter, String categoryFilter, String dateFilter) {
    RentalStatus status = null;
    if (statusFilter != null && !statusFilter.isEmpty()) {
      try {
        status = RentalStatus.valueOf(statusFilter);
      } catch (IllegalArgumentException ex) {
        throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid status filter");
      }
    }
    DeviceCategory category = null;
    if (categoryFilter != null && !categoryFilter.isEmpty()) {
      try {
        category = DeviceCategory.valueOf(categoryFilter);
      } catch (IllegalArgumentException ex) {
        throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid category filter (CAMERA or LENS)");
      }
    }
    LocalDate date = null;
    if (dateFilter != null && !dateFilter.isEmpty()) {
      date = parseStrictDate(dateFilter, "date");
    }

    List<Rental> rentals = rentalRepository.findAllByOrderByIdAsc();
    if (status != null) {
      final RentalStatus targetStatus = status;
      rentals = rentals.stream().filter(r -> r.getStatus() == targetStatus).toList();
    }
    if (category != null) {
      final DeviceCategory targetCategory = category;
      rentals = rentals.stream().filter(r -> r.getDevice().getCategory() == targetCategory).toList();
    }
    if (date != null) {
      final LocalDate targetDate = date;
      // Both ends of the rental period are included: startDate <= D <= endDate.
      rentals = rentals.stream()
          .filter(r -> !r.getStartDate().isAfter(targetDate) && !r.getEndDate().isBefore(targetDate))
          .toList();
    }
    return rentals;
  }

  public Rental findRental(Long rentalId) {
    return rentalRepository.findById(rentalId)
        .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Rental not found"));
  }

  public Rental pickUpRental(Long rentalId) {
    Rental rental = findRental(rentalId);
    if (rental.getStatus() != RentalStatus.RESERVED) {
      throw new ApiException(HttpStatus.CONFLICT, "Only RESERVED rentals can be picked up");
    }
    LocalDate today = getToday();
    if (today.isBefore(rental.getStartDate()) || today.isAfter(rental.getEndDate())) {
      throw new ApiException(HttpStatus.CONFLICT, "Pick-up is only allowed during the rental period");
    }
    rental.setStatus(RentalStatus.PICKED_UP);
    return rentalRepository.save(rental);
  }

  private boolean hasConflict(Long deviceId, LocalDate start, LocalDate end) {
    return hasConflict(deviceId, null, start, end);
  }

  /** True when another RESERVED/PICKED_UP rental of the device shares at least one day with [start, end]. */
  private boolean hasConflict(Long deviceId, Long excludedRentalId, LocalDate start, LocalDate end) {
    return rentalRepository.findByDeviceIdAndStatusIn(deviceId, ACTIVE_STATUSES).stream()
        .filter(other -> excludedRentalId == null || !other.getId().equals(excludedRentalId))
        .anyMatch(other -> periodsOverlap(start, end, other.getStartDate(), other.getEndDate()));
  }

  public Rental createRental(CreateRentalRequest request) {
    if (request == null || request.getCustomerName() == null || request.getCustomerName().isBlank()) {
      throw new ApiException(HttpStatus.BAD_REQUEST, "customerName is required");
    }
    if (request.getDeviceId() == null) {
      throw new ApiException(HttpStatus.BAD_REQUEST, "deviceId is required");
    }
    Device device = deviceRepository.findById(request.getDeviceId())
        .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Device not found"));
    LocalDate startDate = parseStrictDate(request.getStartDate(), "startDate");
    LocalDate endDate = parseStrictDate(request.getEndDate(), "endDate");
    if (startDate.isBefore(getToday())) {
      throw new ApiException(HttpStatus.BAD_REQUEST, "startDate cannot be in the past");
    }
    if (endDate.isBefore(startDate)) {
      throw new ApiException(HttpStatus.BAD_REQUEST, "endDate cannot be before startDate");
    }
    long days = ChronoUnit.DAYS.between(startDate, endDate) + 1;
    if (days > MAX_RENTAL_DAYS) {
      throw new ApiException(HttpStatus.BAD_REQUEST, "A rental lasts at most 14 days");
    }
    if (hasConflict(device.getId(), startDate, endDate)) {
      throw new ApiException(HttpStatus.CONFLICT, "Device is already rented in this period");
    }

    Rental rental = new Rental();
    rental.setDevice(device);
    rental.setCustomerName(request.getCustomerName().trim());
    rental.setStartDate(startDate);
    rental.setEndDate(endDate);
    rental.setRentalFee((int) days * device.getDailyRate());
    rental.setDeposit(device.getDeposit());
    rental.setStatus(RentalStatus.RESERVED);
    return rentalRepository.save(rental);
  }

  /** Days 1-3 at 100% of the daily rate, day 4 onwards at 80% (rounded half-up to whole VND). */
  public static int calculateExtensionFee(int addedDays, int dailyRate) {
    int fullPriceDays = Math.min(addedDays, FULL_PRICE_ADDED_DAYS);
    int discountedDays = Math.max(addedDays - FULL_PRICE_ADDED_DAYS, 0);
    return fullPriceDays * dailyRate + (int) Math.round(discountedDays * dailyRate * DISCOUNTED_EXTENSION_RATE);
  }

  public List<RentalExtension> listExtensions(Long rentalId) {
    return rentalExtensionRepository.findByRentalIdOrderByIdAsc(rentalId);
  }

  public Map<String, Object> getExtensionHistory(Long rentalId) {
    Rental rental = findRental(rentalId);
    return Map.of("rental", rental, "history", listExtensions(rentalId));
  }

  @Transactional
  public Map<String, Object> extendRental(Long rentalId, String rawNewEndDate) {
    Rental rental = findRental(rentalId);

    LocalDate newEndDate = parseStrictDate(rawNewEndDate, "newEndDate");
    LocalDate oldEndDate = rental.getEndDate();
    if (!newEndDate.isAfter(oldEndDate)) {
      throw new ApiException(HttpStatus.BAD_REQUEST, "newEndDate must be after the current endDate " + oldEndDate);
    }
    long addedDays = ChronoUnit.DAYS.between(oldEndDate, newEndDate);
    if (addedDays > MAX_ADDED_DAYS) {
      throw new ApiException(HttpStatus.BAD_REQUEST, "One extension adds at most " + MAX_ADDED_DAYS + " days");
    }

    if (rental.getStatus() != RentalStatus.RESERVED && rental.getStatus() != RentalStatus.PICKED_UP) {
      throw new ApiException(HttpStatus.CONFLICT, "Only RESERVED or PICKED_UP rentals can be extended");
    }
    LocalDate today = getToday();
    if (oldEndDate.isBefore(today)) {
      throw new ApiException(HttpStatus.CONFLICT, "Rental is overdue and cannot be extended");
    }
    if (rental.getExtensionCount() >= MAX_EXTENSION_COUNT) {
      throw new ApiException(HttpStatus.CONFLICT, "A rental can be extended at most " + MAX_EXTENSION_COUNT + " times");
    }
    // Only the added days [oldEndDate + 1, newEndDate] are checked; both ends inclusive.
    if (hasConflict(rental.getDevice().getId(), rental.getId(), oldEndDate.plusDays(1), newEndDate)) {
      throw new ApiException(HttpStatus.CONFLICT, "Device is booked by another rental in the added days");
    }

    int fee = calculateExtensionFee((int) addedDays, rental.getDevice().getDailyRate());
    rental.setEndDate(newEndDate);
    rental.setExtensionCount(rental.getExtensionCount() + 1);
    rental.setExtensionFee(rental.getExtensionFee() + fee);
    Rental saved = rentalRepository.save(rental);

    RentalExtension extension = new RentalExtension();
    extension.setRentalId(saved.getId());
    extension.setOldEndDate(oldEndDate);
    extension.setNewEndDate(newEndDate);
    extension.setAddedDays((int) addedDays);
    extension.setFee(fee);
    extension.setCreatedDate(today);
    rentalExtensionRepository.save(extension);

    return Map.of("rental", saved, "fee", fee, "history", listExtensions(saved.getId()));
  }

  /** Late days 1-2 at 50% of the daily rate, day 3 onwards at 100%; total capped at the deposit. */
  public static int calculateLateFee(long lateDays, int dailyRate, int deposit) {
    if (lateDays <= 0) {
      return 0;
    }
    long halfPriceDays = Math.min(lateDays, HALF_PRICE_LATE_DAYS);
    long fullPriceDays = Math.max(lateDays - HALF_PRICE_LATE_DAYS, 0);
    long fee = Math.round(halfPriceDays * dailyRate * HALF_PRICE_LATE_RATE) + fullPriceDays * dailyRate;
    return (int) Math.min(fee, deposit);
  }

  /** Missing or null damageFee means 0; otherwise it must be a JSON integer between 0 and Integer.MAX_VALUE. */
  private int parseDamageFee(JsonNode body) {
    JsonNode node = body == null ? null : body.get("damageFee");
    if (node == null || node.isNull()) {
      return 0;
    }
    if (!node.isIntegralNumber() || !node.canConvertToInt() || node.intValue() < 0) {
      throw new ApiException(HttpStatus.BAD_REQUEST, "damageFee must be a whole number >= 0");
    }
    return node.intValue();
  }

  /**
   * Returns a PICKED_UP rental on TODAY and settles the deposit.
   * Early return (TODAY < endDate): no refund of unused days, lateFee = 0 (docs/spec.md section 6.1).
   */
  @Transactional
  public Rental returnRental(Long rentalId, JsonNode body) {
    Rental rental = findRental(rentalId);
    int damageFee = parseDamageFee(body);
    if (rental.getStatus() != RentalStatus.PICKED_UP) {
      throw new ApiException(HttpStatus.CONFLICT, "Only PICKED_UP rentals can be returned");
    }

    LocalDate today = getToday();
    long lateDays = Math.max(ChronoUnit.DAYS.between(rental.getEndDate(), today), 0);
    int lateFee = calculateLateFee(lateDays, rental.getDevice().getDailyRate(), rental.getDeposit());
    long totalCharge = (long) lateFee + damageFee;

    rental.setLateFee(lateFee);
    rental.setDamageFee(damageFee);
    rental.setRefundAmount((int) Math.max(rental.getDeposit() - totalCharge, 0));
    rental.setExtraCharge((int) Math.max(totalCharge - rental.getDeposit(), 0));
    rental.setStatus(RentalStatus.RETURNED);
    rental.setReturnedDate(today);
    return rentalRepository.save(rental);
  }
}
