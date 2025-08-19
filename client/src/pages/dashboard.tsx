
import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { ChartLine, Search, Download, LogOut, Users, Filter, Zap, Sparkles, TrendingUp } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { useLocation } from "wouter";
import { LoadingSpinner } from "@/components/ui/loading-spinner";
import { useToast } from "@/hooks/use-toast";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";

interface Lead {
  username: string;
  bio?: string;
  followerCount?: number;
  email?: string;
}

export default function Dashboard() {
  const [searchKeyword, setSearchKeyword] = useState("");
  const [minFollowers, setMinFollowers] = useState("");
  const [maxFollowers, setMaxFollowers] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(50);

  const { user, logout } = useAuth();
  const [, setLocation] = useLocation();
  const { toast } = useToast();

  useEffect(() => {
    if (!user) {
      setLocation("/login");
    }
  }, [user, setLocation]);

  const [searchTerm, setSearchTerm] = useState("");

  const {
    data: leads = [],
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ["leads", user?.id, searchTerm, minFollowers, maxFollowers],
    queryFn: async () => {
      if (!user) return [];

      // Always fetch data when user is logged in

      try {
        // Set auth context for RLS
        await supabase.auth.getSession();

        // Try different table name variations
        const tableNames = ['Ig-leads', 'ig_leads', 'ig-leads', 'IgLeads', 'igLeads', 'leads', 'instagram_leads'];
        let workingTable = null;
        let tableSchema = null;

        // First, find a working table
        for (const tableName of tableNames) {
          try {
            console.log('Testing table:', tableName);

            // Test if table exists and get schema
            const { data: schemaData, error: schemaError } = await supabase
              .from(tableName)
              .select('*')
              .limit(1);

            if (!schemaError) {
              console.log(`Found working table: ${tableName}`);
              workingTable = tableName;

              // Get column names from the first row or use introspection
              if (schemaData && schemaData.length > 0) {
                tableSchema = Object.keys(schemaData[0]);
                console.log('Table columns:', tableSchema);
              }
              break;
            }
          } catch (err) {
            console.log(`Table ${tableName} not accessible:`, err);
          }
        }

        if (!workingTable) {
          throw new Error('No accessible Instagram leads table found. Please check table names: ' + tableNames.join(', '));
        }

        // Map common column variations
        const getColumnName = (desired: string) => {
          if (!tableSchema) return desired;

          const variations = {
            username: ['username', 'user_name', 'handle', 'instagram_handle', 'ig_username'],
            bio: ['bio', 'biography', 'description', 'about', 'profile_bio'],
            followerCount: ['followerCount', 'follower_count', 'followers', 'follower_number', 'following_count'],
            email: ['email', 'email_address', 'contact_email', 'user_email']
          };

          const possibleNames = variations[desired] || [desired];
          return possibleNames.find(name => tableSchema.includes(name)) || desired;
        };

        // Build dynamic select statement based on available columns
        const usernameCol = getColumnName('username');
        const bioCol = getColumnName('bio');
        const followersCol = getColumnName('followerCount');
        const emailCol = getColumnName('email');

        let selectCols = `${usernameCol}`;
        if (tableSchema?.includes(bioCol)) selectCols += `, ${bioCol}`;
        if (tableSchema?.includes(followersCol)) selectCols += `, ${followersCol}`;
        if (tableSchema?.includes(emailCol)) selectCols += `, ${emailCol}`;

        console.log('Using select columns:', selectCols);

        // Build query with auth context
        let query = supabase
          .from(workingTable)
          .select(selectCols);

        // Apply search term filter with flexible column names
        if (searchTerm) {
          const searchConditions = [];
          if (tableSchema?.includes(usernameCol)) {
            searchConditions.push(`${usernameCol}.ilike.%${searchTerm}%`);
          }
          if (tableSchema?.includes(bioCol)) {
            searchConditions.push(`${bioCol}.ilike.%${searchTerm}%`);
          }
          if (tableSchema?.includes(emailCol)) {
            searchConditions.push(`${emailCol}.ilike.%${searchTerm}%`);
          }

          if (searchConditions.length > 0) {
            query = query.or(searchConditions.join(','));
          }
        }

        // Apply minimum follower count filter
        if (minFollowers && !isNaN(parseInt(minFollowers)) && tableSchema?.includes(followersCol)) {
          query = query.gte(followersCol, parseInt(minFollowers));
        }

        // Apply maximum follower count filter
        if (maxFollowers && !isNaN(parseInt(maxFollowers)) && tableSchema?.includes(followersCol)) {
          query = query.lte(followersCol, parseInt(maxFollowers));
        }

        console.log('Executing query on table:', workingTable);
        
        // First, get total count to understand data size
        const { count: totalCount, error: countError } = await supabase
          .from(workingTable)
          .select('*', { count: 'exact', head: true });

        if (countError) {
          console.error('Count query error:', countError);
        } else {
          console.log('Total records in table:', totalCount);
        }
        
        // Fetch all records without any limits using explicit large range
        const { data, error } = await query.range(0, 999999999);

        if (error) {
          console.error('Supabase query error:', error);

          // If RLS is blocking, try without user filter
          if (error.message.includes('RLS') || error.message.includes('policy')) {
            console.log('RLS may be blocking access. Trying public access...');

            // Try a simple count query first
            const { data: countData, error: countError } = await supabase
              .from(workingTable)
              .select('*', { count: 'exact', head: true });

            if (countError) {
              throw new Error(`RLS policy error: ${error.message}. Please check your Supabase RLS policies for table '${workingTable}' or disable RLS for testing.`);
            }

            console.log('Table accessible, row count:', countData);
          }

          throw new Error(`Database error: ${error.message}`);
        }

        console.log('Successfully fetched leads data:', data?.length || 0, 'records from table:', workingTable);
        console.log('Expected total from count:', totalCount);
        
        if (data && totalCount && data.length < totalCount) {
          console.warn(`Warning: Only fetched ${data.length} out of ${totalCount} total records. Supabase may have internal limits.`);
        }

        // Normalize the data to match our Lead interface
        const normalizedData = data?.map((row: any) => ({
          username: row[usernameCol] || row.username || '',
          bio: row[bioCol] || row.bio || '',
          followerCount: row[followersCol] || row.followerCount || 0,
          email: row[emailCol] || row.email || ''
        })) || [];

        return normalizedData as Lead[];

      } catch (err) {
        console.error('Query function error:', err);
        throw err;
      }
    },
    enabled: !!user,
    retry: 1,
  });

  const handleSearch = () => {
    setSearchTerm(searchKeyword);
  };

  const handleClearFilters = () => {
    setSearchKeyword("");
    setSearchTerm("");
    setMinFollowers("");
    setMaxFollowers("");
    setCurrentPage(1);
  };

  const handleLogout = () => {
    logout();
    setLocation("/");
    toast({
      title: "Signed out",
      description: "You have been successfully signed out.",
    });
  };

  const handleExportCSV = async () => {
    try {
      const leadsToExport = paginatedLeads.length > 0 ? leads : [];

      if (!leadsToExport || leadsToExport.length === 0) {
        toast({
          title: "No data to export",
          description: "There are no leads to export.",
          variant: "destructive",
        });
        return;
      }

      // Generate CSV with better formatting
      const csvHeaders = "Username,Bio,Follower Count,Email";
      const csvRows = leadsToExport.map(lead =>
        `"${lead.username || ''}","${(lead.bio || '').replace(/"/g, '""')}","${lead.followerCount || 0}","${lead.email || ''}"`
      );

      const csv = [csvHeaders, ...csvRows].join('\n');

      // Create and download file
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `leads_${new Date().toISOString().split('T')[0]}.csv`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);

      toast({
        title: "Export successful",
        description: `Exported ${leadsToExport.length} leads to CSV.`,
      });
    } catch (error) {
      console.error('Export error:', error);
      toast({
        title: "Export failed",
        description: "Failed to export leads. Please try again.",
        variant: "destructive",
      });
    }
  };

  // Pagination
  const totalPages = Math.ceil(leads.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const paginatedLeads = leads.slice(startIndex, startIndex + itemsPerPage);

  if (!user) {
    return null;
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-red-900 via-purple-900 to-blue-900 flex items-center justify-center">
        <div className="text-center bg-white/10 backdrop-blur-md rounded-2xl border border-white/20 p-8 shadow-2xl">
          <h2 className="text-2xl font-bold text-white mb-4">Error loading dashboard</h2>
          <p className="text-white/70 mb-4">Failed to load your leads. Please try again.</p>
          <Button 
            onClick={() => window.location.reload()}
            className="bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700"
          >
            Retry
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 relative overflow-hidden">
      {/* Animated background elements */}
      <div className="absolute inset-0">
        <div className="absolute top-0 left-0 w-96 h-96 bg-blue-500/10 rounded-full blur-3xl animate-pulse"></div>
        <div className="absolute bottom-0 right-0 w-80 h-80 bg-purple-500/10 rounded-full blur-3xl animate-pulse delay-1000"></div>
        <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-72 h-72 bg-indigo-500/10 rounded-full blur-3xl animate-pulse delay-500"></div>
      </div>

      {/* Top Navigation */}
      <nav className="relative z-10 backdrop-blur-md bg-white/5 border-b border-white/10 shadow-lg">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center">
              <div className="bg-gradient-to-r from-blue-500 to-purple-600 p-2 rounded-lg mr-3">
                <ChartLine className="text-white text-xl" />
              </div>
              <span className="text-xl font-bold text-white">LeadFlow</span>
              <span className="ml-4 px-3 py-1 bg-white/10 backdrop-blur-sm rounded-full text-sm text-white/80 border border-white/20">Dashboard</span>
            </div>
            <div className="flex items-center space-x-4">
              <div className="flex items-center space-x-2 bg-white/10 backdrop-blur-sm rounded-full px-4 py-2 border border-white/20">
                <div className="w-8 h-8 bg-gradient-to-r from-blue-500 to-purple-600 rounded-full flex items-center justify-center">
                  <span className="text-white text-sm font-medium">{user.name?.charAt(0) || 'U'}</span>
                </div>
                <span className="text-sm text-white" data-testid="text-username">
                  {user.name}
                </span>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={handleLogout}
                className="text-white hover:bg-white/10 backdrop-blur-sm"
                data-testid="button-logout"
              >
                <LogOut className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>
      </nav>

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Page Header */}
        <div className="mb-8">
          <div className="flex items-center mb-4">
            <div className="bg-gradient-to-r from-blue-500 to-purple-600 p-3 rounded-xl mr-4">
              <Users className="text-white text-2xl" />
            </div>
            <div>
              <h1 className="text-3xl font-bold text-white">Lead Management</h1>
              <p className="text-white/70">Organize and export your leads efficiently</p>
            </div>
          </div>
          
          {/* Stats Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
            {[
              { icon: Users, label: "Total Leads", value: leads.length.toLocaleString(), gradient: "from-blue-500 to-cyan-500" },
              { icon: TrendingUp, label: "Filtered Results", value: paginatedLeads.length.toLocaleString(), gradient: "from-purple-500 to-pink-500" },
              { icon: Sparkles, label: "Active Searches", value: searchTerm ? "1" : "0", gradient: "from-green-500 to-blue-500" }
            ].map((stat, index) => (
              <div key={index} className="bg-white/10 backdrop-blur-md rounded-2xl border border-white/20 p-6 shadow-xl">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-white/70 text-sm">{stat.label}</p>
                    <p className="text-2xl font-bold text-white">{stat.value}</p>
                  </div>
                  <div className={`bg-gradient-to-r ${stat.gradient} p-3 rounded-xl`}>
                    <stat.icon className="text-white w-6 h-6" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Filters Section */}
        <div className="bg-white/10 backdrop-blur-md rounded-2xl border border-white/20 p-6 shadow-xl mb-6">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            {/* Keyword Search */}
            <div>
              <Label className="block text-sm font-medium text-white mb-2">
                Search Keywords
              </Label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Input
                    type="text"
                    value={searchKeyword}
                    onChange={(e) => setSearchKeyword(e.target.value)}
                    placeholder="Search in username, bio, email..."
                    className="pl-10 bg-white/10 backdrop-blur-sm border-white/30 text-white placeholder:text-white/50 focus:border-white/50 focus:ring-white/25"
                    data-testid="input-search"
                    onKeyPress={(e) => e.key === 'Enter' && handleSearch()}
                  />
                  <Search className="absolute left-3 top-3 h-4 w-4 text-white/50" />
                </div>
                <Button
                  onClick={handleSearch}
                  className="bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 shadow-lg"
                  data-testid="button-search"
                >
                  <Search className="h-4 w-4" />
                </Button>
              </div>
            </div>

            {/* Minimum Followers Filter */}
            <div>
              <Label className="block text-sm font-medium text-white mb-2">Min Followers</Label>
              <Input
                type="number"
                value={minFollowers}
                onChange={(e) => setMinFollowers(e.target.value)}
                placeholder="Min Followers"
                className="bg-white/10 backdrop-blur-sm border-white/30 text-white placeholder:text-white/50 focus:border-white/50 focus:ring-white/25"
                data-testid="input-min-followers"
                onKeyPress={(e) => e.key === 'Enter' && handleSearch()}
              />
            </div>

            {/* Maximum Followers Filter */}
            <div>
              <Label className="block text-sm font-medium text-white mb-2">Max Followers</Label>
              <Input
                type="number"
                value={maxFollowers}
                onChange={(e) => setMaxFollowers(e.target.value)}
                placeholder="Max Followers"
                className="bg-white/10 backdrop-blur-sm border-white/30 text-white placeholder:text-white/50 focus:border-white/50 focus:ring-white/25"
                data-testid="input-max-followers"
                onKeyPress={(e) => e.key === 'Enter' && handleSearch()}
              />
            </div>

            {/* Action Buttons */}
            <div className="flex flex-col gap-2">
              <Button
                onClick={handleExportCSV}
                className="bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700 shadow-lg"
                data-testid="button-export"
              >
                <Download className="h-4 w-4 mr-2" />
                Export CSV
              </Button>
              <Button
                onClick={handleClearFilters}
                variant="outline"
                className="border-white/30 text-white hover:bg-white/10 backdrop-blur-sm"
                data-testid="button-clear-filters"
              >
                Clear Filters
              </Button>
            </div>
          </div>
        </div>

        {/* Results Summary */}
        <div className="flex justify-between items-center mb-4">
          <p className="text-sm text-white/70" data-testid="text-results-count">
            {searchTerm || minFollowers || maxFollowers ? (
              <>
                <span className="font-medium text-white">{leads.length}</span> leads found
                <span className="text-blue-400 ml-2">(filtered)</span>
              </>
            ) : (
              <>
                <span className="font-medium text-white">{leads.length}</span> total leads
                <span className="text-green-400 ml-2">(all data)</span>
              </>
            )}
          </p>
          <div className="flex items-center space-x-2">
            <span className="text-sm text-white/70">Show:</span>
            <Select value={itemsPerPage.toString()} onValueChange={(value) => {
              setItemsPerPage(parseInt(value));
              setCurrentPage(1);
            }}>
              <SelectTrigger className="w-20 bg-white/10 backdrop-blur-sm border-white/30 text-white">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-slate-800/90 backdrop-blur-md border-white/20">
                <SelectItem value="25">25</SelectItem>
                <SelectItem value="50">50</SelectItem>
                <SelectItem value="100">100</SelectItem>
                <SelectItem value="500">500</SelectItem>
                <SelectItem value="1000">1000</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Leads Table */}
        <div className="bg-white/10 backdrop-blur-md rounded-2xl border border-white/20 shadow-xl overflow-hidden">
          <div className="overflow-x-auto">
            {isLoading ? (
              <div className="flex items-center justify-center py-12">
                <div className="bg-gradient-to-r from-blue-500 to-purple-600 p-3 rounded-xl mr-4">
                  <LoadingSpinner className="text-white" />
                </div>
                <span className="text-white">Loading leads...</span>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow className="border-white/20 hover:bg-white/5">
                    <TableHead className="w-12 text-white">
                      <input
                        type="checkbox"
                        className="rounded border-white/30 bg-white/10 text-blue-500 focus:ring-blue-500/25"
                      />
                    </TableHead>
                    <TableHead className="text-white">Username</TableHead>
                    <TableHead className="text-white">Bio</TableHead>
                    <TableHead className="text-white">Followers</TableHead>
                    <TableHead className="text-white">Email</TableHead>
                    <TableHead className="text-white">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paginatedLeads.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center py-12">
                        <div className="text-white/70">
                          {searchTerm || minFollowers || maxFollowers ? (
                            <>
                              <div className="bg-gradient-to-r from-yellow-500 to-orange-500 p-4 rounded-2xl w-16 h-16 mx-auto mb-4 flex items-center justify-center">
                                <Filter className="text-white text-2xl" />
                              </div>
                              <p className="text-lg font-medium text-white">No leads found</p>
                              <p className="text-sm">Try adjusting your search criteria or keywords.</p>
                            </>
                          ) : (
                            <>
                              <div className="bg-gradient-to-r from-blue-500 to-purple-600 p-4 rounded-2xl w-16 h-16 mx-auto mb-4 flex items-center justify-center">
                                <Search className="text-white text-2xl" />
                              </div>
                              <p className="text-lg font-medium text-white">No data available</p>
                              <p className="text-sm">Please check your database connection and table configuration.</p>
                            </>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ) : (
                    paginatedLeads.map((lead) => (
                      <TableRow key={lead.username} className="border-white/20 hover:bg-white/5 transition-colors" data-testid={`row-lead-${lead.username}`}>
                        <TableCell>
                          <input
                            type="checkbox"
                            className="rounded border-white/30 bg-white/10 text-blue-500 focus:ring-blue-500/25"
                          />
                        </TableCell>
                        <TableCell>
                          <div className="text-sm font-medium text-white">@{lead.username}</div>
                        </TableCell>
                        <TableCell>
                          <div className="text-sm text-white/80 max-w-xs truncate">{lead.bio || 'No bio available'}</div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center">
                            <Badge className="bg-gradient-to-r from-blue-500 to-purple-600 text-white border-0">
                              {lead.followerCount?.toLocaleString() || '0'}
                            </Badge>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="text-sm text-white/80">{lead.email || 'No email'}</div>
                        </TableCell>
                        <TableCell>
                          <div className="flex space-x-2">
                            <Button variant="link" size="sm" className="text-blue-400 hover:text-blue-300 p-0">
                              View
                            </Button>
                            <Button variant="link" size="sm" className="text-white/60 hover:text-white/80 p-0">
                              Contact
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            )}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="bg-white/5 backdrop-blur-sm px-4 py-3 border-t border-white/20 sm:px-6">
              <div className="flex items-center justify-between">
                <div className="flex items-center text-sm text-white/70">
                  <span>Showing</span>
                  <span className="font-medium mx-1 text-white">{startIndex + 1}</span>
                  <span>to</span>
                  <span className="font-medium mx-1 text-white">{Math.min(startIndex + itemsPerPage, leads.length)}</span>
                  <span>of</span>
                  <span className="font-medium mx-1 text-white">{leads.length}</span>
                  <span>results</span>
                </div>
                <div className="flex items-center space-x-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                    disabled={currentPage === 1}
                    className="border-white/30 text-white hover:bg-white/10 backdrop-blur-sm"
                    data-testid="button-previous"
                  >
                    Previous
                  </Button>
                  {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                    const page = i + 1;
                    return (
                      <Button
                        key={page}
                        variant={currentPage === page ? "default" : "outline"}
                        size="sm"
                        onClick={() => setCurrentPage(page)}
                        className={currentPage === page 
                          ? "bg-gradient-to-r from-blue-500 to-purple-600 text-white border-0" 
                          : "border-white/30 text-white hover:bg-white/10 backdrop-blur-sm"}
                        data-testid={`button-page-${page}`}
                      >
                        {page}
                      </Button>
                    );
                  })}
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
                    disabled={currentPage === totalPages}
                    className="border-white/30 text-white hover:bg-white/10 backdrop-blur-sm"
                    data-testid="button-next"
                  >
                    Next
                  </Button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
