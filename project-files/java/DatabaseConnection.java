import java.sql.*;
import java.util.ArrayList;
import java.util.List;

/**
 * DatabaseConnection.java — all SQL work lives here (JDBC + PreparedStatement).
 *
 * Change URL / USER / PASSWORD to match your MySQL setup.
 * Run database/traffic_database.sql first so the tables exist.
 */
public class DatabaseConnection {

    private static final String URL = "jdbc:mysql://localhost:3306/traffic_db?useSSL=false&serverTimezone=UTC";
    private static final String USER = "root";
    private static final String PASSWORD = "root";

    public static Connection connect() throws SQLException {
        return DriverManager.getConnection(URL, USER, PASSWORD);
    }

    /* ---------------- sensors: INSERT / SELECT / UPDATE / DELETE ---------------- */

    public static void insertSensor(Sensor s) {
        String sql = "INSERT INTO sensors(sensor_id, road_name, location, status) VALUES (?,?,?,?)";
        try (Connection c = connect(); PreparedStatement ps = c.prepareStatement(sql)) {
            ps.setString(1, s.getSensorId());
            ps.setString(2, s.getRoadName());
            ps.setString(3, s.getLocation());
            ps.setString(4, s.getStatus());
            ps.executeUpdate();
            System.out.println("Sensor inserted: " + s.getSensorId());
        } catch (SQLException e) {
            System.out.println("insertSensor failed: " + e.getMessage());
        }
    }

    public static List<Sensor> selectSensors() {
        List<Sensor> list = new ArrayList<>();
        String sql = "SELECT sensor_id, road_name, location, status FROM sensors ORDER BY sensor_id";
        try (Connection c = connect(); PreparedStatement ps = c.prepareStatement(sql);
             ResultSet rs = ps.executeQuery()) {
            while (rs.next()) {
                list.add(new Sensor(rs.getString(1), rs.getString(2), rs.getString(3), rs.getString(4)));
            }
        } catch (SQLException e) {
            System.out.println("selectSensors failed: " + e.getMessage());
        }
        return list;
    }

    public static void updateSensorStatus(String sensorId, String status) {
        String sql = "UPDATE sensors SET status = ? WHERE sensor_id = ?";
        try (Connection c = connect(); PreparedStatement ps = c.prepareStatement(sql)) {
            ps.setString(1, status);
            ps.setString(2, sensorId);
            System.out.println("Rows updated: " + ps.executeUpdate());
        } catch (SQLException e) {
            System.out.println("updateSensorStatus failed: " + e.getMessage());
        }
    }

    public static void deleteSensor(String sensorId) {
        String sql = "DELETE FROM sensors WHERE sensor_id = ?";
        try (Connection c = connect(); PreparedStatement ps = c.prepareStatement(sql)) {
            ps.setString(1, sensorId);
            System.out.println("Rows deleted: " + ps.executeUpdate());
        } catch (SQLException e) {
            System.out.println("deleteSensor failed: " + e.getMessage());
        }
    }

    /* ---------------- readings ---------------- */

    public static void insertReading(TrafficReading r) {
        String sql = "INSERT INTO traffic_readings(sensor_id, road_name, reading_time, " +
                     "vehicle_count, average_speed, congestion_level) VALUES (?,?,?,?,?,?)";
        try (Connection c = connect(); PreparedStatement ps = c.prepareStatement(sql)) {
            ps.setString(1, r.getSensorId());
            ps.setString(2, r.getRoadName());
            ps.setString(3, r.getFormattedTime());
            ps.setInt(4, r.getVehicleCount());
            ps.setDouble(5, r.getAverageSpeed());
            ps.setString(6, r.getCongestionLevel());
            ps.executeUpdate();
        } catch (SQLException e) {
            System.out.println("insertReading failed: " + e.getMessage());
        }
    }

    public static void insertReadings(List<TrafficReading> readings) {
        String sql = "INSERT INTO traffic_readings(sensor_id, road_name, reading_time, " +
                     "vehicle_count, average_speed, congestion_level) VALUES (?,?,?,?,?,?)";
        try (Connection c = connect(); PreparedStatement ps = c.prepareStatement(sql)) {
            for (TrafficReading r : readings) {
                ps.setString(1, r.getSensorId());
                ps.setString(2, r.getRoadName());
                ps.setString(3, r.getFormattedTime());
                ps.setInt(4, r.getVehicleCount());
                ps.setDouble(5, r.getAverageSpeed());
                ps.setString(6, r.getCongestionLevel());
                ps.addBatch();
            }
            System.out.println("Readings stored: " + ps.executeBatch().length);
        } catch (SQLException e) {
            System.out.println("insertReadings failed: " + e.getMessage());
        }
    }

    /** GROUP BY + aggregate functions, ORDER BY — the traffic analysis query. */
    public static void printTrafficAnalysis() {
        String sql = "SELECT road_name, SUM(vehicle_count) AS total, AVG(vehicle_count) AS avg_veh, " +
                     "AVG(average_speed) AS avg_speed, MAX(vehicle_count) AS peak, " +
                     "MIN(average_speed) AS worst_speed " +
                     "FROM traffic_readings GROUP BY road_name ORDER BY total DESC";
        try (Connection c = connect(); PreparedStatement ps = c.prepareStatement(sql);
             ResultSet rs = ps.executeQuery()) {
            System.out.printf("%-16s %8s %8s %10s %6s %11s%n",
                    "ROAD", "TOTAL", "AVG VEH", "AVG SPEED", "PEAK", "WORST SPEED");
            while (rs.next()) {
                System.out.printf("%-16s %8d %8.1f %10.1f %6d %11.1f%n",
                        rs.getString("road_name"), rs.getInt("total"), rs.getDouble("avg_veh"),
                        rs.getDouble("avg_speed"), rs.getInt("peak"), rs.getDouble("worst_speed"));
            }
        } catch (SQLException e) {
            System.out.println("printTrafficAnalysis failed: " + e.getMessage());
        }
    }

    /** Export readings to CSV so the Python ML module can train on them. */
    public static void exportReadingsCsv(String path) {
        String sql = "SELECT sensor_id, road_name, reading_time, vehicle_count, average_speed, " +
                     "congestion_level FROM traffic_readings ORDER BY reading_time";
        try (Connection c = connect(); PreparedStatement ps = c.prepareStatement(sql);
             ResultSet rs = ps.executeQuery();
             java.io.PrintWriter out = new java.io.PrintWriter(path)) {
            out.println("sensor_id,road_name,reading_time,vehicle_count,average_speed,congestion_level");
            int n = 0;
            while (rs.next()) {
                out.printf("%s,%s,%s,%d,%.1f,%s%n", rs.getString(1), rs.getString(2), rs.getString(3),
                        rs.getInt(4), rs.getDouble(5), rs.getString(6));
                n++;
            }
            System.out.println("Exported " + n + " rows to " + path);
        } catch (Exception e) {
            System.out.println("exportReadingsCsv failed: " + e.getMessage());
        }
    }

    /* ---------------- predictions (written by Python, read by Java/dashboard) ---------------- */

    public static void printPredictions() {
        String sql = "SELECT road_name, prediction_time, predicted_vehicle_count, congestion_level, " +
                     "confidence FROM predictions ORDER BY predicted_vehicle_count DESC";
        try (Connection c = connect(); PreparedStatement ps = c.prepareStatement(sql);
             ResultSet rs = ps.executeQuery()) {
            while (rs.next()) {
                System.out.printf("%-16s %s  %4d veh  %-6s  %.0f%%%n",
                        rs.getString(1), rs.getString(2), rs.getInt(3), rs.getString(4), rs.getDouble(5));
            }
        } catch (SQLException e) {
            System.out.println("printPredictions failed: " + e.getMessage());
        }
    }
}
