import java.time.LocalDateTime;
import java.util.*;

/**
 * TrafficApp.java — menu-driven main class. Run this one.
 *
 *   javac -cp .:mysql-connector-j.jar *.java
 *   java  -cp .:mysql-connector-j.jar TrafficApp
 *
 * Option 9 works fully offline (no MySQL needed) so you can demo instantly.
 */
public class TrafficApp {

    // master data: 10 roads, 8 junctions, 10 sensors
    static final Road[] ROADS = {
        new Road(1, "Main Road",       "Junction A", "Junction B", 3.2, 5),
        new Road(2, "Market Road",     "Junction A", "Junction C", 4.1, 7),
        new Road(3, "College Road",    "Junction B", "Junction D", 5.0, 8),
        new Road(4, "Ring Road",       "Junction C", "Junction D", 6.4, 9),
        new Road(5, "Station Road",    "Junction B", "Junction C", 2.8, 4),
        new Road(6, "Temple Street",   "Junction D", "Junction E", 2.2, 4),
        new Road(7, "Industrial Road", "Junction E", "Junction F", 7.5, 11),
        new Road(8, "Lake View Road",  "Junction C", "Junction G", 3.9, 6),
        new Road(9, "Airport Highway", "Junction F", "Junction H", 12.6, 14),
        new Road(10,"Hospital Road",   "Junction G", "Junction H", 4.4, 7),
    };

    // base volume, free-flow speed, peak factor per road
    static final double[][] PROFILE = {
        {240, 48, 1.95}, {190, 45, 1.80}, {120, 52, 1.60}, {210, 62, 1.70}, {170, 42, 1.85},
        { 95, 38, 1.50}, {150, 55, 1.40}, { 85, 50, 1.30}, {200, 72, 1.45}, {130, 44, 1.35},
    };

    static final List<Sensor> sensors = new ArrayList<>();
    static final TrafficProcessor processor = new TrafficProcessor();
    static final Graph graph = new Graph();

    public static void main(String[] args) {
        for (int i = 0; i < ROADS.length; i++) {
            String id = String.format("S%02d", i + 1);
            String status = i == 6 ? "WARNING" : i == 9 ? "OFFLINE" : "ONLINE";
            sensors.add(new Sensor(id, ROADS[i].getRoadName(), ROADS[i].getStartJunction(), status));
            graph.addRoad(ROADS[i]);
        }

        Scanner sc = new Scanner(System.in);
        while (true) {
            System.out.println("\n=========== SMART CITY TRAFFIC SENSOR SYSTEM ===========");
            System.out.println("1. View sensors                 6. Store readings in SQL");
            System.out.println("2. Add sensor                   7. Traffic analysis (SQL GROUP BY)");
            System.out.println("3. Update sensor status         8. Export readings to CSV (for ML)");
            System.out.println("4. Delete sensor                9. OFFLINE DEMO (no database needed)");
            System.out.println("5. Generate simulated readings  10. Road network graph + BFS");
            System.out.println("11. Search readings             0. Exit");
            System.out.print("Choice: ");

            String choice = sc.nextLine().trim();
            try {
                switch (choice) {
                    case "1" -> sensors.forEach(System.out::println);
                    case "2" -> {
                        System.out.print("Sensor ID: ");   String id = sc.nextLine().toUpperCase();
                        System.out.print("Road name: ");   String road = sc.nextLine();
                        System.out.print("Junction: ");    String loc = sc.nextLine();
                        Sensor s = new Sensor(id, road, loc, "ONLINE");
                        sensors.add(s);
                        DatabaseConnection.insertSensor(s);
                    }
                    case "3" -> {
                        System.out.print("Sensor ID: ");  String id = sc.nextLine().toUpperCase();
                        System.out.print("New status (ONLINE/OFFLINE/WARNING): ");
                        String st = sc.nextLine().toUpperCase();
                        sensors.stream().filter(s -> s.getSensorId().equals(id))
                               .findFirst().ifPresent(s -> s.setStatus(st));
                        DatabaseConnection.updateSensorStatus(id, st);
                    }
                    case "4" -> {
                        System.out.print("Sensor ID: ");  String id = sc.nextLine().toUpperCase();
                        sensors.removeIf(s -> s.getSensorId().equals(id));
                        DatabaseConnection.deleteSensor(id);
                    }
                    case "5" -> generateReadings(24);
                    case "6" -> DatabaseConnection.insertReadings(processor.getProcessed());
                    case "7" -> DatabaseConnection.printTrafficAnalysis();
                    case "8" -> DatabaseConnection.exportReadingsCsv("../data/traffic_data.csv");
                    case "9" -> offlineDemo();
                    case "10" -> {
                        graph.print();
                        System.out.print("Route from (e.g. Junction A): "); String from = sc.nextLine();
                        System.out.print("Route to   (e.g. Junction F): "); String to = sc.nextLine();
                        List<String> path = graph.bfsRoute(from, to);
                        System.out.println(path.isEmpty() ? "No route found"
                                : "BFS route: " + String.join(" -> ", path)
                                  + " | fastest: " + graph.fastestMinutes(from, to) + " min");
                    }
                    case "11" -> {
                        System.out.print("Search text: ");
                        processor.search(sc.nextLine()).forEach(System.out::println);
                    }
                    case "0" -> { System.out.println("Shutting down control room."); return; }
                    default -> System.out.println("Invalid choice.");
                }
            } catch (Exception e) {
                System.out.println("Error: " + e.getMessage());
            }
        }
    }

    /** Generate `hours` hours of readings for every reporting sensor, then process the queue. */
    static void generateReadings(int hours) {
        LocalDateTime start = LocalDateTime.now().minusHours(hours).withMinute(0).withSecond(0).withNano(0);
        for (int h = 0; h <= hours; h++) {
            LocalDateTime t = start.plusHours(h);
            for (int i = 0; i < sensors.size(); i++) {
                Sensor s = sensors.get(i);
                if (!s.isReporting()) continue;
                double[] p = PROFILE[Math.min(i, PROFILE.length - 1)];
                processor.enqueue(processor.simulate(s, t, (int) p[0], p[1], p[2]));
            }
        }
        List<TrafficReading> batch = processor.processQueue();
        System.out.println("Generated and processed " + batch.size() + " readings.");
        batch.stream().limit(5).forEach(System.out::println);
    }

    /** Full pipeline demo without any database: generate -> aggregate -> rank -> graph. */
    static void offlineDemo() {
        if (processor.getProcessed().isEmpty()) generateReadings(24);

        System.out.println("\n--- LIVE TRAFFIC (latest reading per road) ---");
        processor.latestByRoad().values().forEach(System.out::println);

        System.out.println("\n--- HOURLY VOLUME · Main Road (SUM GROUP BY hour) ---");
        processor.volumeByHour("Main Road").forEach((hour, total) ->
                System.out.printf("%02d:00 - %02d:00 -> %d vehicles%n", hour, hour + 1, total));

        System.out.println("\n--- ROADS RANKED BY TOTAL VOLUME (sorting) ---");
        int rank = 1;
        for (Map.Entry<String, Integer> e : processor.roadsByVolumeDesc()) {
            System.out.printf("%2d. %-16s %6d vehicles | avg %.1f veh | avg %.1f km/h | peak %d%n",
                    rank++, e.getKey(), e.getValue(), processor.averageVolume(e.getKey()),
                    processor.averageSpeed(e.getKey()), processor.peakVolume(e.getKey()));
        }

        System.out.println("\n--- ROAD NETWORK GRAPH (adjacency list) ---");
        graph.print();
        System.out.println("BFS Junction A -> Junction F: " + String.join(" -> ", graph.bfsRoute("Junction A", "Junction F")));
        System.out.println("Fastest A -> F: " + graph.fastestMinutes("Junction A", "Junction F") + " minutes");

        System.out.println("\n--- RECENT ACTIVITY (stack, newest first) ---");
        processor.recentActivity().stream().limit(5).forEach(System.out::println);
    }
}
