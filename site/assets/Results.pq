let
    Source = Csv.Document(Web.Contents("https://vivekp088.github.io/f1-race-intelligence/assets/results.csv"),[Delimiter=",",Encoding=65001,QuoteStyle=QuoteStyle.Csv]),
    Headers = Table.PromoteHeaders(Source, [PromoteAllScalars=true]),
    Typed = Table.TransformColumnTypes(Headers,{{"Season", Int64.Type},{"Round", Int64.Type},{"Session", Int64.Type},{"Grid", Int64.Type},{"Finish", Int64.Type},{"Laps", Int64.Type},{"GapSeconds", type number},{"Stops",Int64.Type}}, "en-US")
in
    Typed
