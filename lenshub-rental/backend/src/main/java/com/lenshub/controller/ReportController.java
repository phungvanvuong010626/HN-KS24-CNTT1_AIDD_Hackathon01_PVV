package com.lenshub.controller;

import com.lenshub.service.ReportService;
import java.util.Map;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/reports")
public class ReportController {
  private final ReportService reportService;

  public ReportController(ReportService reportService) {
    this.reportService = reportService;
  }

  @GetMapping("/returns")
  public Map<String, Object> returnReport(
      @RequestParam(required = false) String from,
      @RequestParam(required = false) String to) {
    return reportService.buildReturnReport(from, to);
  }
}
