IF DB_ID('HandmadeHubDB') IS NULL
    CREATE DATABASE HandmadeHubDB;
GO

USE HandmadeHubDB;
GO

CREATE TABLE Users (
    UserID INT IDENTITY(1,1) PRIMARY KEY,
    FullName NVARCHAR(100) NOT NULL,
    Email NVARCHAR(150) NOT NULL UNIQUE,
    PasswordHash NVARCHAR(255) NOT NULL,
    UserRole NVARCHAR(20) NOT NULL DEFAULT 'Customer'
        CHECK (UserRole IN ('Admin', 'Seller', 'Customer')),
    CreatedAt DATETIME2 NOT NULL DEFAULT SYSDATETIME()
);
GO

CREATE TABLE Categories (
    CategoryID INT IDENTITY(1,1) PRIMARY KEY,
    CategoryName NVARCHAR(80) NOT NULL UNIQUE,
    Description NVARCHAR(300) NULL
);
GO

CREATE TABLE Products (
    ProductID INT IDENTITY(1,1) PRIMARY KEY,
    SellerID INT NOT NULL,
    CategoryID INT NOT NULL,
    ProductName NVARCHAR(150) NOT NULL,
    ProductDescription NVARCHAR(1000) NULL,
    Price DECIMAL(10,2) NOT NULL CHECK (Price >= 0),
    ImageURL NVARCHAR(500) NULL,
    StockQuantity INT NOT NULL DEFAULT 0 CHECK (StockQuantity >= 0),
    IsActive BIT NOT NULL DEFAULT 1,
    CreatedAt DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
    CONSTRAINT FK_Products_Users FOREIGN KEY (SellerID) REFERENCES Users(UserID),
    CONSTRAINT FK_Products_Categories FOREIGN KEY (CategoryID) REFERENCES Categories(CategoryID)
);
GO

CREATE TABLE Orders (
    OrderID INT IDENTITY(1,1) PRIMARY KEY,
    CustomerID INT NOT NULL,
    OrderDate DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
    OrderStatus NVARCHAR(30) NOT NULL DEFAULT 'Pending'
        CHECK (OrderStatus IN ('Pending', 'Confirmed', 'Shipped', 'Delivered', 'Cancelled')),
    TotalAmount DECIMAL(10,2) NOT NULL CHECK (TotalAmount >= 0),
    ShippingAddress NVARCHAR(300) NULL,
    CONSTRAINT FK_Orders_Users FOREIGN KEY (CustomerID) REFERENCES Users(UserID)
);
GO

CREATE TABLE OrderItems (
    OrderItemID INT IDENTITY(1,1) PRIMARY KEY,
    OrderID INT NOT NULL,
    ProductID INT NOT NULL,
    Quantity INT NOT NULL CHECK (Quantity > 0),
    UnitPrice DECIMAL(10,2) NOT NULL CHECK (UnitPrice >= 0),
    CONSTRAINT FK_OrderItems_Orders FOREIGN KEY (OrderID) REFERENCES Orders(OrderID),
    CONSTRAINT FK_OrderItems_Products FOREIGN KEY (ProductID) REFERENCES Products(ProductID)
);
GO

CREATE TABLE Reviews (
    ReviewID INT IDENTITY(1,1) PRIMARY KEY,
    ProductID INT NOT NULL,
    CustomerID INT NOT NULL,
    Rating TINYINT NOT NULL CHECK (Rating BETWEEN 1 AND 5),
    ReviewText NVARCHAR(500) NULL,
    ReviewDate DATETIME2 NOT NULL DEFAULT SYSDATETIME(),
    CONSTRAINT FK_Reviews_Products FOREIGN KEY (ProductID) REFERENCES Products(ProductID),
    CONSTRAINT FK_Reviews_Users FOREIGN KEY (CustomerID) REFERENCES Users(UserID),
    CONSTRAINT UQ_Reviews_Product_Customer UNIQUE (ProductID, CustomerID)
);
GO

INSERT INTO Categories (CategoryName, Description) VALUES
('Jewelry', 'Handmade necklaces, earrings and bracelets'),
('Home Decor', 'Handmade decoration and pottery'),
('Art', 'Original art, prints and stationery'),
('Accessories', 'Handmade bags and personal accessories');
GO


INSERT INTO Users (FullName, Email, PasswordHash, UserRole)
VALUES ('Demo Seller', 'seller@handmadehub.local', 'REPLACE_WITH_SECURE_HASH', 'Seller');
GO

INSERT INTO Products
(SellerID, CategoryID, ProductName, ProductDescription, Price, ImageURL, StockQuantity)
VALUES
(1, 2, 'Earth Tone Ceramic Vase', 'A handmade ceramic vase in warm natural tones.', 420.00, NULL, 8),
(1, 1, 'Golden Leaf Earrings', 'Lightweight handmade leaf-inspired earrings.', 280.00, NULL, 12),
(1, 4, 'Woven Summer Bag', 'A woven bag made by hand for everyday use.', 650.00, NULL, 5);
GO

SELECT * FROM Categories;
SELECT ProductID, ProductName, Price, StockQuantity FROM Products WHERE IsActive = 1;
SELECT UserID, FullName, Email, UserRole FROM Users;
GO
