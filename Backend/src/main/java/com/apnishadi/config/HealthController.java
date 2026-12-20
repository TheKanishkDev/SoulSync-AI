package com.apnishadi.config;

import com.apnishadi.push.PushService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

/** Lightweight keep-alive/health probe: no DB hit, answers in ms.
 *  UptimeRobot can ping this instead of /api/profiles. */
@RestController
public class HealthController {
	private final PushService pushService;

	public HealthController(PushService pushService) {
		this.pushService = pushService;
	}

	@GetMapping("/api/health")
	public Map<String, Object> health() {
		return Map.of("status", "ok", "pushEnabled", pushService.isEnabled());
	}
}
