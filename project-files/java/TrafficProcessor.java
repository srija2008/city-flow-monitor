import java.util.*;
import java.util.stream.Collectors;

/**
 * TrafficProcessor.java — the brain of the Java module.
 *
 * Responsibilities:
 *  - generate simulated readings (no physical sensors needed)
 *  - hold incoming readings in a QUEUE and process them FIFO
 *  - keep recent activity in a STACK (newest on top)
 *  - aggregate volume per road and per hour (SUM / AVG / MAX / MIN)
 *  - classify congestion with one fixed, explainable formula
 *  - sort roads by traffic volume (Comparator) and search them
 */
public class TrafficProcessor {

    private final Queue<TrafficReading> incoming = new LinkedList<>();     // QUEUE (FIFO)
    private final Deque<String> activity = new ArrayDeque<>();             // STACK (LIFO)
    private final List<TrafficReading> processed = new ArrayList<>();      // LIST
    private final Random random = new Random(42);                          // fixed seed = repeatable demo
    private int nextReadingId = 1;

    /* ---------------- congestion rule ---------------- */

    /** score = 0.6*volume pressure + 0.4*speed drop  (identical in Python + dashboard) */
    public static double congestionScore(int vehicleCount, double averageSpeed) {
        double volumePressure = Math.min(vehicleCount / 800.0, 1.0);
        double speedDrop = 1.0 - Math.min(averageSpeed / 60.0, 1.0);
        return Math.min(0.6 * volumePressure + 0.4 * speedDrop, 1.0);
    }

    public static String classifyCongestion(int vehicleCount, double averageSpeed) {
        double score = congestionScore(vehicleCount, averageSpeed);
        if (score >= 0.62) return "HIGH";
        if (score >= 0.38) return "MEDIUM";
        return "LOW";
    }

    /** Hour-of-day demand multiplier: morning peak 8-10, evening peak 17-20. */
    public static double hourFactor(int hour) {
        double[] table = {0.16,0.10,0.08,0.09,0.15,0.30,0.52,0.78,1.00,0.96,0.80,0.70,
                          0.68,0.66,0.64,0.70,0.85,0.98,1.00,0.94,0.72,0.50,0.34,0.22};
        return table[((hour % 24) + 24) % 24];
    }

    /* ---------------- reading collection ---------------- */

    /** Simulate one reading for a sensor at the given time. */
    public TrafficReading simulate(Sensor sensor, java.time.LocalDateTime time,
                                   int baseVolume, double freeSpeed, double peakFactor) {
        double demand = hourFactor(time.getHour());
        boolean weekend = time.getDayOfWeek().getValue() >= 6;
        if (weekend) demand *= 0.72;

        double noise = 0.88 + random.nextDouble() * 0.26;
        int vehicles = (int) Math.max(12, Math.round(baseVolume * (0.35 + demand * peakFactor) * noise));
        double load = Math.min(vehicles / 780.0, 1.05);
        double speed = Math.max(8, freeSpeed * (1 - 0.72 * load) * (0.94 + random.nextDouble() * 0.12));

        return new TrafficReading(nextReadingId++, sensor.getSensorId(), sensor.getRoadName(),
                time, vehicles, Math.round(speed * 10) / 10.0);
    }

    /** Sensor hands the reading to the queue. */
    public void enqueue(TrafficReading reading) {
        incoming.add(reading);
        push("QUEUED  " + reading.getSensorId() + " " + reading.getVehicleCount() + " veh");
    }

    /** Drain the queue in arrival order and keep the processed readings. */
    public List<TrafficReading> processQueue() {
        List<TrafficReading> batch = new ArrayList<>();
        while (!incoming.isEmpty()) {
            TrafficReading r = incoming.poll();          // FIFO
            processed.add(r);
            batch.add(r);
            push("PROCESSED " + r.getRoadName() + " -> " + r.getCongestionLevel());
        }
        return batch;
    }

    public List<TrafficReading> getProcessed() { return processed; }

    private void push(String message) {
        activity.push(message);                           // LIFO
        while (activity.size() > 20) activity.removeLast();
    }

    public List<String> recentActivity() { return new ArrayList<>(activity); }

    /* ---------------- aggregation ---------------- */

    /** SUM(vehicle_count) GROUP BY road_name */
    public Map<String, Integer> totalVolumeByRoad() {
        Map<String, Integer> totals = new LinkedHashMap<>();
        for (TrafficReading r : processed) {
            totals.merge(r.getRoadName(), r.getVehicleCount(), Integer::sum);
        }
        return totals;
    }

    /** SUM(vehicle_count) GROUP BY HOUR(reading_time) — e.g. 08:00-09:00 -> 1900 */
    public Map<Integer, Integer> volumeByHour(String roadName) {
        Map<Integer, Integer> totals = new TreeMap<>();
        for (TrafficReading r : processed) {
            if (roadName != null && !r.getRoadName().equals(roadName)) continue;
            totals.merge(r.getHour(), r.getVehicleCount(), Integer::sum);
        }
        return totals;
    }

    /** AVG(vehicle_count) for a road */
    public double averageVolume(String roadName) {
        return processed.stream()
                .filter(r -> r.getRoadName().equals(roadName))
                .mapToInt(TrafficReading::getVehicleCount)
                .average().orElse(0);
    }

    /** AVG(average_speed) for a road */
    public double averageSpeed(String roadName) {
        return processed.stream()
                .filter(r -> r.getRoadName().equals(roadName))
                .mapToDouble(TrafficReading::getAverageSpeed)
                .average().orElse(0);
    }

    /** MAX(vehicle_count) / MIN(average_speed) for a road */
    public int peakVolume(String roadName) {
        return processed.stream()
                .filter(r -> r.getRoadName().equals(roadName))
                .mapToInt(TrafficReading::getVehicleCount)
                .max().orElse(0);
    }

    public double minSpeed(String roadName) {
        return processed.stream()
                .filter(r -> r.getRoadName().equals(roadName))
                .mapToDouble(TrafficReading::getAverageSpeed)
                .min().orElse(0);
    }

    /* ---------------- searching & sorting ---------------- */

    /** Linear search on road / sensor text. */
    public List<TrafficReading> search(String query) {
        String q = query.toLowerCase();
        return processed.stream()
                .filter(r -> r.getRoadName().toLowerCase().contains(q)
                          || r.getSensorId().toLowerCase().contains(q))
                .collect(Collectors.toList());
    }

    /** Binary search for an exact sensor id on a sorted sensor list — O(log n). */
    public static Sensor binarySearchSensor(List<Sensor> sortedSensors, String sensorId) {
        int lo = 0, hi = sortedSensors.size() - 1;
        while (lo <= hi) {
            int mid = (lo + hi) / 2;
            int cmp = sortedSensors.get(mid).getSensorId().compareTo(sensorId);
            if (cmp == 0) return sortedSensors.get(mid);
            if (cmp < 0) lo = mid + 1; else hi = mid - 1;
        }
        return null;
    }

    /** Sort roads by total traffic volume, busiest first (Comparator). */
    public List<Map.Entry<String, Integer>> roadsByVolumeDesc() {
        List<Map.Entry<String, Integer>> rows = new ArrayList<>(totalVolumeByRoad().entrySet());
        rows.sort(Map.Entry.<String, Integer>comparingByValue().reversed());
        return rows;
    }

    /** Latest reading per road (HashMap for O(1) lookup). */
    public Map<String, TrafficReading> latestByRoad() {
        Map<String, TrafficReading> latest = new LinkedHashMap<>();
        for (TrafficReading r : processed) {
            TrafficReading cur = latest.get(r.getRoadName());
            if (cur == null || r.getReadingTime().isAfter(cur.getReadingTime())) {
                latest.put(r.getRoadName(), r);
            }
        }
        return latest;
    }
}
