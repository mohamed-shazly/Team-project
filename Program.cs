using System.Security.Cryptography;
using Microsoft.Data.SqlClient;

var builder = WebApplication.CreateBuilder(args);
var app = builder.Build();
var connectionString = builder.Configuration.GetConnectionString("HandmadeHub")!;
app.UseDefaultFiles();
app.UseStaticFiles();

app.MapGet("/api/products", async () =>
{
    var products = new List<object>();
    await using var con = new SqlConnection(connectionString);
    await con.OpenAsync();
    const string sql = @"SELECT p.ProductID, p.ProductName, c.CategoryName, u.FullName,
                                p.Price, p.ImageURL, p.StockQuantity
                         FROM Products p
                         INNER JOIN Categories c ON c.CategoryID = p.CategoryID
                         INNER JOIN Users u ON u.UserID = p.SellerID
                         WHERE p.IsActive = 1 ORDER BY p.ProductID";
    await using var cmd = new SqlCommand(sql, con);
    await using var reader = await cmd.ExecuteReaderAsync();
    while (await reader.ReadAsync())
        products.Add(new { id = reader.GetInt32(0), name = reader.GetString(1),
            category = reader.GetString(2), maker = reader.GetString(3),
            price = reader.GetDecimal(4), image = reader.IsDBNull(5) ? "" : reader.GetString(5),
            stock = reader.GetInt32(6) });
    return Results.Ok(products);
});

app.MapPost("/api/auth/register", async (RegisterRequest request) =>
{
    if (string.IsNullOrWhiteSpace(request.Name) || string.IsNullOrWhiteSpace(request.Email) || request.Password.Length < 4)
        return Results.BadRequest(new { message = "Enter your name, email and a password of at least 4 characters." });
    await using var con = new SqlConnection(connectionString);
    await con.OpenAsync();
    await using (var check = new SqlCommand("SELECT COUNT(1) FROM Users WHERE Email=@Email", con))
    {
        check.Parameters.AddWithValue("@Email", request.Email.Trim());
        if ((int)await check.ExecuteScalarAsync()! > 0)
            return Results.Conflict(new { message = "This email is already registered." });
    }
    var salt = RandomNumberGenerator.GetBytes(16);
    var hash = Rfc2898DeriveBytes.Pbkdf2(request.Password, salt, 100_000, HashAlgorithmName.SHA256, 32);
    var stored = Convert.ToBase64String(salt) + ":" + Convert.ToBase64String(hash);
    await using var cmd = new SqlCommand(@"INSERT INTO Users(FullName,Email,PasswordHash,UserRole)
        OUTPUT INSERTED.UserID VALUES(@Name,@Email,@Hash,'Customer')", con);
    cmd.Parameters.AddWithValue("@Name", request.Name.Trim());
    cmd.Parameters.AddWithValue("@Email", request.Email.Trim().ToLowerInvariant());
    cmd.Parameters.AddWithValue("@Hash", stored);
    var id = (int)await cmd.ExecuteScalarAsync()!;
    return Results.Ok(new { id, name = request.Name.Trim(), email = request.Email.Trim().ToLowerInvariant() });
});

app.MapPost("/api/auth/login", async (LoginRequest request) =>
{
    await using var con = new SqlConnection(connectionString);
    await con.OpenAsync();
    await using var cmd = new SqlCommand("SELECT UserID,FullName,Email,PasswordHash FROM Users WHERE Email=@Email", con);
    cmd.Parameters.AddWithValue("@Email", request.Email.Trim().ToLowerInvariant());
    await using var reader = await cmd.ExecuteReaderAsync();
    if (!await reader.ReadAsync()) return Results.Unauthorized();
    var stored = reader.GetString(3).Split(':');
    if (stored.Length != 2) return Results.Unauthorized();
    var salt = Convert.FromBase64String(stored[0]);
    var expected = Convert.FromBase64String(stored[1]);
    var actual = Rfc2898DeriveBytes.Pbkdf2(request.Password, salt, 100_000, HashAlgorithmName.SHA256, expected.Length);
    if (!CryptographicOperations.FixedTimeEquals(actual, expected)) return Results.Unauthorized();
    return Results.Ok(new { id = reader.GetInt32(0), name = reader.GetString(1), email = reader.GetString(2) });
});

app.MapPost("/api/orders", async (OrderRequest request) =>
{
    if (request.UserId <= 0 || request.Items.Count == 0 || request.Items.Any(x => x.ProductId <= 0 || x.Quantity <= 0))
        return Results.BadRequest(new { message = "Invalid order details." });
    await using var con = new SqlConnection(connectionString);
    await con.OpenAsync();
    await using var tx = (SqlTransaction)await con.BeginTransactionAsync();
    try
    {
        decimal total = 0;
        var validated = new List<(int id, int qty, decimal price)>();
        foreach (var item in request.Items)
        {
            await using var productCmd = new SqlCommand("SELECT Price,StockQuantity FROM Products WHERE ProductID=@Id AND IsActive=1", con, tx);
            productCmd.Parameters.AddWithValue("@Id", item.ProductId);
            await using var reader = await productCmd.ExecuteReaderAsync();
            if (!await reader.ReadAsync()) { await tx.RollbackAsync(); return Results.BadRequest(new { message = "A product is no longer available." }); }
            var price = reader.GetDecimal(0); var stock = reader.GetInt32(1);
            await reader.CloseAsync();
            if (stock < item.Quantity) { await tx.RollbackAsync(); return Results.BadRequest(new { message = "Not enough stock for one of the products." }); }
            total += price * item.Quantity;
            validated.Add((item.ProductId, item.Quantity, price));
        }
        await using var orderCmd = new SqlCommand(@"INSERT INTO Orders(CustomerID,TotalAmount) OUTPUT INSERTED.OrderID VALUES(@UserId,@Total)", con, tx);
        orderCmd.Parameters.AddWithValue("@UserId", request.UserId);
        orderCmd.Parameters.AddWithValue("@Total", total);
        var orderId = (int)await orderCmd.ExecuteScalarAsync()!;
        foreach (var item in validated)
        {
            await using var itemCmd = new SqlCommand("INSERT INTO OrderItems(OrderID,ProductID,Quantity,UnitPrice) VALUES(@Order,@Product,@Qty,@Price); UPDATE Products SET StockQuantity=StockQuantity-@Qty WHERE ProductID=@Product", con, tx);
            itemCmd.Parameters.AddWithValue("@Order", orderId); itemCmd.Parameters.AddWithValue("@Product", item.id);
            itemCmd.Parameters.AddWithValue("@Qty", item.qty); itemCmd.Parameters.AddWithValue("@Price", item.price);
            await itemCmd.ExecuteNonQueryAsync();
        }
        await tx.CommitAsync();
        return Results.Ok(new { orderId, total, message = "Order saved in SQL Server." });
    }
    catch
    {
        await tx.RollbackAsync();
        return Results.Problem("Could not save the order.");
    }
});

app.MapGet("/api/health", () => Results.Ok(new { status = "API is running" }));
app.Run();

record RegisterRequest(string Name, string Email, string Password);
record LoginRequest(string Email, string Password);
record OrderRequest(int UserId, List<OrderItemRequest> Items);
record OrderItemRequest(int ProductId, int Quantity);
